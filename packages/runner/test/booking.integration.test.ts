import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { bookingFlows } from '../../../flows/booking-flows.ts';
import { trace } from '../../tracer/src/trace.ts';
import { runBooking } from '../src/booking-run.ts';

test('independent booking builds: identical control and planted review total', async t => {
  const output = resolve('test-results/ripple');
  mkdirSync(output, { recursive: true });
  const repo = mkdtempSync(join(output, 'fixture-'));
  t.after(() => rmSync(repo, { recursive: true, force: true, maxRetries: 3 }));
  const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
  execFileSync('git', ['clone', '--quiet', '--local', '--', process.cwd(), repo]);
  const base = git('rev-parse', 'HEAD');
  await t.test('all four identical routes complete with zero differences', async () => {
    const selection = trace({ repo, baseSha: base, headSha: base });
    selection.mode = 'all';
    selection.routes = Object.keys(bookingFlows).map(route => ({ route, existsOn: 'both', paths: [] }));
    const { report, path } = await runBooking(repo, selection, '', output);
    console.log('Control report:', path);
    assert.equal(report.verdict, 'clear', JSON.stringify(report.diagnostics));
    assert.deepEqual(report.findings, []);
    for (const side of [report.captures.base, report.captures.head]) {
      assert.equal(side.coverage.length, 4);
      assert.ok(side.coverage.every(row => row.status === 'passed'));
      assert.equal(side.checkpoints.length, 9);
      assert.ok(side.checkpoints.find(c => c.route === '/booking/step-2' && c.id === 'flow-end')?.requests.some(r => r.pathAndQuery === '/api/quote'));
    }
  });
  await t.test('a wrong total produces visual evidence before the step 4 assertion fails', async () => {
    const path = join(repo, 'apps/booking/src/step-4.ts');
    const source = readFileSync(path, 'utf8'), planted = source.replace('£{{ state.total() }}', '£{{ state.total() + 10 }}');
    assert.notEqual(source, planted);
    writeFileSync(path, planted);
    git('add', 'apps/booking/src/step-4.ts');
    git('-c', 'user.name=Ripple fixture', '-c', 'user.email=fixture@example.com', 'commit', '-qm', 'Plant a ten-pound error in the displayed total');
    const selection = trace({ repo, baseSha: base, headSha: 'HEAD' });
    assert.deepEqual(selection.routes.map(r => r.route), ['/booking/step-4']);
    const result = await runBooking(repo, selection, 'ripple-intent: /booking/step-2', output);
    console.log('Planted report:', result.path);
    const report = result.report;
    assert.equal(report.verdict, 'incomplete');
    assert.equal(report.captures.base.coverage[0].status, 'passed');
    assert.equal(report.captures.head.coverage[0].status, 'error');
    assert.ok(report.captures.head.errors.some(e => e.message.includes('£130')));
    assert.ok(report.findings.some(f => f.route === '/booking/step-4' && f.checkpoint === 'review-total' && f.signal === 'visual' && f.classification === 'possible-side-effect' && Number(f.changedPixels) > 0));
  });
});
