import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from '../src/png.ts';
import { compare } from '../src/compare.ts';
import { capture } from '../../runner/src/capture.ts';
import type { Capture, Checkpoint, Trace } from '../../runner/src/types.ts';

const route = '/booking/step-4';
const trace: Trace = { base: 'a'.repeat(40), head: 'b'.repeat(40), changedFiles: [], mode: 'all', routes: [{ route, existsOn: 'both', paths: [] }], unresolved: [] };
const point: Checkpoint = { route, id: 'review', screenshot: 'assets/a.png', requests: [], consoleErrors: [], violations: [] };
function side(label: 'base' | 'head'): Capture {
  return { side: label, revision: trace[label], coverage: [{ route, status: 'passed', required: ['review'] }], status: 'complete', checkpoints: [structuredClone(point)], errors: [] };
}

test('compare evidence, intent and coverage', async t => {
  const artifactDir = mkdtempSync(join(tmpdir(), 'ripple-compare-'));
  t.after(() => rmSync(artifactDir, { recursive: true, force: true }));
  mkdirSync(join(artifactDir, 'assets'));
  function png(name: string, width: number) {
    const img = new PNG({ width, height: 1 });
    img.data.fill(255);
    writeFileSync(join(artifactDir, 'assets', name), PNG.sync.write(img));
  }
  png('a.png', 1);
  for (const [signal, field, entry] of [
    ['request', 'requests', { method: 'POST', pathAndQuery: '/confirm', body: '{}', count: 2 }],
    ['console', 'consoleErrors', { message: 'Mock error', count: 1 }],
    ['axe', 'violations', { rule: 'label', target: '["#party"]' }],
  ] as const) await t.test(signal + ' with and without intent', () => {
    const base = side('base'), head = side('head');
    Object.assign(head.checkpoints[0], { [field]: [entry] });
    const input = { trace, base, head, artifactDir };
    const report = compare(input);
    assert.equal(report.verdict, 'review');
    assert.deepEqual(report.findings.map(f => [f.signal, f.kind, f.classification]), [[signal, 'added', 'possible-side-effect']]);
    const intended = compare({ ...input, intentText: 'ripple-intent: ' + route });
    assert.equal(intended.verdict, 'clear');
    assert.equal(intended.findings[0].classification, 'intended');
  });
  await t.test('request counts change even when method, URL and body match', () => {
    const base = side('base'), head = side('head');
    const req = { method: 'GET', pathAndQuery: '/api/trips', body: null, count: 1 };
    base.checkpoints[0].requests.push(req);
    head.checkpoints[0].requests.push({ ...req, count: 2 });
    const report = compare({ trace, base, head, artifactDir });
    assert.equal(report.findings[0].kind, 'changed');
  });
  await t.test('different dimensions are a visual difference', () => {
    png('wide.png', 2);
    const base = side('base'), head = side('head');
    head.checkpoints[0].screenshot = 'assets/wide.png';
    const report = compare({ trace, base, head, artifactDir });
    assert.equal(report.findings[0].signal, 'visual');
    assert.equal(report.verdict, 'review');
  });
  await t.test('missing flow is not checked and makes the report incomplete', async () => {
    const options = { repo: '.', trace, artifactDir, flows: {}, prepare: async () => { }, recipe: async () => { throw Error('Unexpected build'); } };
    const base = await capture({ ...options, side: 'base' }), head = await capture({ ...options, side: 'head' });
    assert.equal(base.coverage[0].status, 'not checked');
    assert.equal(compare({ trace, base, head, artifactDir }).verdict, 'incomplete');
  });
  await t.test('missing screenshot or checkpoint prevents a clear result', () => {
    const base = side('base'), head = side('head');
    head.checkpoints[0].screenshot = 'assets/missing.png';
    assert.equal(compare({ trace, base, head, artifactDir }).verdict, 'incomplete');
    head.checkpoints = [];
    assert.equal(compare({ trace, base, head, artifactDir }).verdict, 'incomplete');
  });
});
