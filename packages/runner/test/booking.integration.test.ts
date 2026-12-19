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
      const quoteEnd = side.checkpoints.find(c => c.flowRoute === '/booking/step-2' && c.id === 'flow-end');
      assert.equal(quoteEnd?.route, '/booking/step-3');
      assert.ok(quoteEnd.requests.some(r => r.pathAndQuery === '/api/quote' && r.route === '/booking/step-2'));
      assert.equal(side.checkpoints.find(c => c.route === '/booking/step-3' && c.id === 'extra-selected')?.observation?.value, '£150');
    }
  });
  await t.test('a shared fare regression with step 2 intent finishes and flags the step 4 total', async () => {
    const file = 'apps/booking/src/booking-state.ts';
    const path = join(repo, file);
    const source = readFileSync(path, 'utf8'), planted = source.replace('this.hasBike() ? bikeFee : 0', "this.hasBike() ? bikeFee : this.trip().id === 'coast' ? 10 : 0");
    assert.notEqual(source, planted);
    writeFileSync(path, planted);
    git('add', file);
    git('-c', 'user.name=Ripple fixture', '-c', 'user.email=fixture@example.com', 'commit', '-qm', 'Plant a ten-pound error in the displayed total');
    const selection = trace({ repo, baseSha: base, headSha: 'HEAD' });
    assert.deepEqual(selection.routes.map(r => r.route).sort(), Object.keys(bookingFlows).sort());
    const result = await runBooking(repo, selection, 'ripple-intent: /booking/step-2', output);
    console.log('Planted report:', result.path);
    const report = result.report;
    assert.equal(report.verdict, 'review', JSON.stringify(report.diagnostics));
    for (const capture of Object.values(report.captures)) {
      assert.equal(capture.status, 'complete');
      assert.ok(capture.coverage.every(row => row.status === 'passed'));
    }
    const total = report.findings.find(f => f.checkpoint === 'review-total' && f.signal === 'visual');
    assert.equal(total?.detail, 'Total due: £120 → £130');
    assert.ok(total?.previews && total.diffImage);
    for (const f of report.findings.filter(f => f.signal === 'visual')) {
      for (const capture of Object.values(report.captures)) {
        const point = capture.checkpoints.find(p => p.id === f.checkpoint && p.route === f.route);
        assert.ok(point?.observation?.labelBounds?.width, 'label geometry for ' + f.route + ' ' + f.checkpoint);
      }
    }
    assert.ok(report.findings.some(f => f.route === '/booking/step-2' && f.classification === 'intended'));
    assert.ok(report.findings.some(f => f.route === '/booking/step-4' && f.checkpoint === 'review-total' && f.signal === 'visual' && f.classification === 'possible-side-effect' && Number(f.changedPixels) > 0));
  });
});
