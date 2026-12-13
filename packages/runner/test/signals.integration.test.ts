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
