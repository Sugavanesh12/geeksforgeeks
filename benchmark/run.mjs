import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, relative, resolve, sep} from 'node:path';
import {performance} from 'node:perf_hooks';
import {buildBooking} from '../packages/runner/src/build.ts';
import {runBooking} from '../packages/runner/src/booking-run.ts';
import {trace} from '../packages/tracer/src/trace.ts';
import {markdown, score, totals} from './score.mjs';

const sha256 = text => createHash('sha256').update(text).digest('hex');
const secondsSince = start => Number(((performance.now() - start) / 1000).toFixed(2));
const textFile = async path => (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
const git = (cwd, args, input) => execFileSync('git', ['-C', cwd, ...args], {
  encoding:'utf8', input, stdio:['pipe','pipe','pipe'], windowsHide:true
}).trim();

async function frozenCases() {
  const body = await textFile(new URL('./expectations.json', import.meta.url));
  const {baseline, cases} = JSON.parse(body);
  if (!/^[0-9a-f]{40}$/.test(baseline) || new Set(cases.map(c => c.id)).size !== 19
      || cases.length !== 19 || cases.filter(c => c.expected.length).length !== 15) {
    throw Error('Expected 19 unique cases with 15 regressions and four controls');
  }
  for (const item of cases) {
    if (!/^([BC]\d{2})$/.test(item.id) || !/^(?:patches\/[BC]\d{2}|B07-request-body\/plant)\.patch$/.test(item.patch)) {
      throw Error('Invalid benchmark case path: ' + item.id);
    }
    item.patchText = await textFile(new URL(item.patch, import.meta.url));
    if (sha256(item.patchText) !== item.sha256) throw Error('Frozen patch changed: ' + item.id);
  }
  return {baseline, cases, oracleSha256:sha256(body)};
}

function diagnostic(report, scored) {
  const issue = report.diagnostics[0]?.message;
  if (issue) return issue.split('\n')[0].slice(0, 260);
  if (scored.missing.length && !scored.observed.length) return 'No matching change reached the recorded checkpoints.';
  if (scored.missing.length) return 'The expected route and signal pair was absent from the findings.';
  if (scored.extras.length) return 'The report flagged pairs outside the frozen expectations.';
  return '';
}

async function run() {
  const start = performance.now();
  const oracle = await frozenCases();
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const destination = resolve(process.argv[2] ?? 'test-results/benchmark');
  await mkdir(destination, {recursive:true});
  const output = await mkdtemp(join(destination, 'run-'));
  const temp = await mkdtemp(join(tmpdir(), 'ripple-benchmark-'));
  try {
    const fixture = join(temp, 'fixture');
    git(root, ['clone','--quiet','--no-hardlinks','--no-checkout','--',root,fixture]);
    git(fixture, ['checkout','--quiet','--detach',oracle.baseline]);
    for (const item of oracle.cases) git(fixture, ['apply','--check','--unidiff-zero','-'], item.patchText);
    const baselineCheckout = join(temp, 'baseline');
    const baseBuild = await buildBooking(fixture, oracle.baseline, baselineCheckout);
    const modules = join(baselineCheckout, 'node_modules');
    const recipe = (repo, revision, checkout) => revision === oracle.baseline
      ? Promise.resolve(baseBuild)
      : buildBooking(repo, revision, checkout, modules);

    const records = [];
    console.log('Frozen expectations', oracle.oracleSha256);
    console.log('Artifacts', output);
    for (const item of oracle.cases) {
      const caseStart = performance.now();
      git(fixture, ['checkout','--quiet','--detach',oracle.baseline]);
      git(fixture, ['apply','--index','--unidiff-zero','-'], item.patchText);
      git(fixture, ['-c','user.name=Ripple Benchmark','-c','user.email=benchmark@example.com',
        'commit','--quiet','-m',item.id + ' ' + item.name]);
      const head = git(fixture, ['rev-parse','HEAD']);
      try {
        const selection = trace({repo:fixture, baseSha:oracle.baseline, headSha:head});
        const {report, path} = await runBooking(fixture, selection, 'ripple-intent: ' + item.intent,
          join(output, item.id), recipe);
        const scored = score(item, report);
        records.push({id:item.id, name:item.name, head, intent:item.intent, expected:item.expected, ...scored,
          diagnostic:diagnostic(report, scored), seconds:secondsSince(caseStart),
          report:relative(output, path).split(sep).join('/')});
      } catch (error) {
        records.push({id:item.id, name:item.name, head, intent:item.intent, expected:item.expected,
          outcome:'incomplete', missing:item.expected, extras:[], observed:[],
          diagnostic:String(error).split('\n')[0].slice(0, 260), seconds:secondsSince(caseStart)});
      }
      const row = records.at(-1);
      console.log(row.id, row.outcome, row.seconds + 's');
    }
    const result = {baseline:oracle.baseline, oracleSha256:oracle.oracleSha256,
      seconds:secondsSince(start), totals:totals(records), cases:records};
    await writeFile(join(output, 'results.json'), JSON.stringify(result, null, 2) + '\n');
    await writeFile(join(output, 'results.md'), markdown(result));
    console.log(JSON.stringify(result.totals));
  } finally {
    await rm(temp, {recursive:true, force:true, maxRetries:3});
  }
}

await run();
