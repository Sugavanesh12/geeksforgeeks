import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { capture } from '../src/capture.ts';
import type { Flow, Trace } from '../src/types.ts';
import { compare } from '../../compare/src/compare.ts';

test('Chromium records mock request, console and axe changes at the same checkpoint', async t => {
  const route = '/fixture';
  const trace: Trace = {
    base: 'a'.repeat(40), head: 'b'.repeat(40), mode: 'all', changedFiles: [], unresolved: [],
    routes: [{ route, existsOn: 'both', paths: [] }],
  };
  const artifactDir = await mkdtemp(join(tmpdir(), 'ripple-signals-'));
  t.after(() => rm(artifactDir, { recursive: true, force: true }));
  const flow: Flow = {
    checkpoints: ['ready'],
    async run(page, checkpoint) {
      await page.goto(route);
      await page.waitForSelector('[data-ready]');
      await checkpoint(page, 'ready');
    },
  };
  const options = {
    repo: '.', trace, artifactDir, flows: { [route]: flow },
    async prepare(page: Page) {
      await page.route('**/api/**', r => r.fulfill({ json: {} }));
    },
    async recipe(_repo: string, sha: string, directory: string) {
      const head = sha === trace.head;
      await mkdir(directory);
      await writeFile(join(directory, 'index.html'), `<!DOCTYPE html><html lang="en"><title>Fixture</title>
        <main><h1>Search</h1><input id="search" ${head ? '' : 'aria-label="Search"'}></main>
        <script>fetch('/api/${head ? 'new' : 'old'}').then(() => {
          ${head ? "console.error('Mock error')" : ''}
          document.body.dataset.ready = '1';
        })</script></html>`);
      return directory;
    },
  };
  const base = await capture({ ...options, side: 'base' });
  const head = await capture({ ...options, side: 'head' });
  const report = compare({ trace, base, head, artifactDir });
  assert.equal(report.verdict, 'review', JSON.stringify(report.diagnostics));
  const atReady = report.findings.filter(f => f.checkpoint === 'ready');
  assert.ok(atReady.some(f => f.signal === 'request' && f.kind === 'added' && f.headEvidence?.includes('/api/new')));
  assert.ok(atReady.some(f => f.signal === 'console' && f.headEvidence?.includes('Mock error')));
  assert.ok(atReady.some(f => f.signal === 'axe' && f.headEvidence?.includes('"rule":"label"')));
  assert.ok(atReady.every(f => f.classification === 'possible-side-effect'));
});

test('assigns rendered and request evidence to its own route after delayed updates', async t => {
  const entry = '/first', destination = '/second';
  const trace: Trace = {
    base: 'a'.repeat(40), head: 'b'.repeat(40), mode: 'affected', changedFiles: [], unresolved: [],
    routes: [{route: entry, existsOn: 'both', paths: []}, {route: destination, existsOn: 'both', paths: []}],
  };
  const artifactDir = await mkdtemp(join(tmpdir(), 'ripple-route-capture-'));
  t.after(() => rm(artifactDir, {recursive: true, force: true}));
  const options = {
    repo: '.', trace, artifactDir,
    flows: {
      [entry]: {checkpoints: ['transition'], async run(page: Page, checkpoint: Parameters<Flow['run']>[1]) {
        await page.goto(entry);
        await page.evaluate(() => {
          void fetch('/api/quote').then(response => response.json()).then(({message}) => {
            console.error(message);
            history.pushState({}, '', '/second');
            document.querySelector('h1')!.textContent = 'Updating';
            requestAnimationFrame(() => {
              document.querySelector('h1')!.textContent = 'Rendering';
              requestAnimationFrame(() => { document.querySelector('h1')!.textContent = message; });
            });
          });
        });
        await checkpoint(page, 'transition');
      }},
      [destination]: {
        checkpoints: [],
        async run(page: Page) { await page.goto(destination); },
        async observe(page: Page) {
          const h1 = page.getByRole('heading');
          return {label: 'Status', value: await h1.innerText(), bounds: {x:0,y:0,width:0,height:0}};
        },
      },
    },
    async prepare(page: Page) {
      await page.route('**/api/quote', async request => {
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
        await request.fulfill({ json: {message: page.url().includes('revision=head') ? 'Head ready' : 'Base ready'} });
      });
    },
    async recipe(_repo: string, sha: string, directory: string) {
      await mkdir(directory);
      const revision = sha === trace.head ? 'head' : 'base';
      await writeFile(join(directory, 'index.html'), '\x3c!DOCTYPE html><html lang="en"><title>Fixture</title>'
        + '<main><h1>Start</h1></main><script>if(location.pathname==="/first")'
        + 'history.replaceState({},"","/first?revision=' + revision + '")</script>');
      return directory;
    },
  };
  const base = await capture({...options, side: 'base'});
  const head = await capture({...options, side: 'head'});
  for (const side of [base, head]) {
    assert.equal(side.status, 'complete', JSON.stringify(side.errors));
    const point = side.checkpoints.find(p => p.id === 'transition');
    assert.equal(point?.route, destination);
    assert.equal(point.flowRoute, entry);
    assert.equal(point.requests[0]?.route, entry);
    assert.equal(point.consoleErrors[0]?.route, entry);
    assert.equal(point.observation?.value, side === base ? 'Base ready' : 'Head ready');
  }
  const report = compare({...options, base, head, intentText: 'ripple-intent: ' + destination});
  assert.equal(report.verdict, 'review', JSON.stringify(report.diagnostics));
  assert.ok(report.findings.some(f => f.checkpoint === 'transition' && f.route === destination
    && f.signal === 'visual' && f.classification === 'intended'));
  assert.ok(report.findings.some(f => f.checkpoint === 'transition' && f.route === entry
    && f.signal === 'console' && f.classification === 'possible-side-effect'));
  assert.ok(!report.findings.some(f => f.route === entry && f.signal === 'visual'));
});
