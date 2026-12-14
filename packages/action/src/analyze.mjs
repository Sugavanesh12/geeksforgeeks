import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, appendFile, readdir, lstat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const digest = body => createHash('sha256').update(body ?? '').digest('hex');

export function pullRequest(event) {
  const pr = event.pull_request;
  if (!Number.isSafeInteger(pr?.number) || pr.number < 1 ||
      ![pr.base?.sha, pr.head?.sha].every(sha => typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha)) ||
      (pr.body != null && typeof pr.body !== 'string')) {
    throw new Error('Invalid pull request event');
  }
  return pr;
}

export function summarize(report) {
  const {trace, captures, findings, verdict} = report;
  if (report.schemaVersion !== 1 || !['clear', 'review', 'incomplete'].includes(verdict) ||
      !Array.isArray(trace?.routes) || !Array.isArray(findings) || !Array.isArray(report.diagnostics)) {
    throw new Error('Invalid Ripple report');
  }
  const sides = ['base', 'head'];
  const errors = sides.map(side => {
    const capture = captures[side];
    if (capture.side !== side || capture.revision !== trace[side] ||
        !['complete', 'incomplete'].includes(capture.status) ||
        !Array.isArray(capture.coverage) || !Array.isArray(capture.errors)) {
      throw new Error('Invalid Ripple capture');
    }
    return capture.status === 'incomplete' || capture.errors.length > 0 ||
      capture.coverage.some(row => row.status !== 'passed');
  }).some(Boolean);
  const routes = trace.routes.length;
  const checked = trace.routes.filter(route => {
    const present = sides.filter(side => route.existsOn === side || route.existsOn === 'both');
    if (!present.length) throw new Error('Invalid route presence');
    return present.every(side => {
      const rows = captures[side].coverage.filter(row => row.route === route.route);
      return rows.length === 1 && rows[0].status === 'passed';
    });
  }).length;
  const possible = findings.filter(f => f.classification === 'possible-side-effect').length;
  const intended = findings.filter(f => f.classification === 'intended').length;
  if (intended + possible !== findings.length) throw new Error('Invalid finding classification');
  const incomplete = verdict === 'incomplete' || errors || checked !== routes || report.diagnostics.length > 0;
  return { verdict: incomplete ? 'incomplete' : possible ? 'review' : 'clear', routes, checked, possible, intended };
}

async function verifyArtifact(reportPath) {
  const assets = join(dirname(reportPath), 'assets');
  const assetDir = await lstat(assets).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (assetDir && !assetDir.isDirectory()) throw new Error('Invalid screenshot directory');
  const names = assetDir ? await readdir(assets) : [];
  if (names.length > 200 || names.some(name => !/^[\w-]+\.png$/.test(name))) {
    throw new Error('Invalid evidence asset list');
  }
  let bytes = 0;
  for (const path of [reportPath, ...names.map(name => join(assets, name))]) {
    const info = await lstat(path);
    if (!info.isFile()) throw new Error('Invalid evidence file');
    bytes += info.size;
  }
  if (bytes > 64 * 1024 * 1024) throw new Error('Report exceeds the artifact size limit');
}

async function main() {
  const pr = pullRequest(JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8')));
  const repo = process.cwd();
  const out = resolve(process.argv[2]);
  const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
  const baseSha = git('merge-base', pr.base.sha, pr.head.sha);
  const {trace} = await import(pathToFileURL(join(repo, 'packages/tracer/src/trace.ts')));
  const {runBooking} = await import(pathToFileURL(join(repo, 'packages/runner/src/booking-run.ts')));
  const result = await runBooking(repo, trace({repo, baseSha, headSha:pr.head.sha}),
    Buffer.byteLength(pr.body ?? '') <= 65536 ? pr.body ?? '' : '', join(out, 'report'));
  const counts = summarize(result.report);
  await verifyArtifact(result.path);
  await mkdir(join(out, 'summary'), {recursive:true});
  await writeFile(join(out, 'summary', 'summary.json'), JSON.stringify({
    version:1, pr:pr.number, head:pr.head.sha, bodyDigest:digest(pr.body), ...counts
  }));
  const headline = {clear:'No side effects found', review:'Review possible side effects', incomplete:'Check incomplete'};
  await appendFile(process.env.GITHUB_STEP_SUMMARY,
    '## Ripple · ' + headline[counts.verdict] + '\n\nRoutes checked: ' + counts.checked + '/' + counts.routes +
    '\n\nPossible side effects: ' + counts.possible + ' · On intended route: ' + counts.intended + '\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await main();
  } catch (error) {
    // Print one escaped line so PR-controlled messages cannot become workflow commands.
    const detail = JSON.stringify(String(error?.message ?? error).slice(0, 1000))
      .replaceAll(':', '\\u003a').replaceAll('[', '\\u005b');
    console.error('Ripple tooling failure: ' + detail);
    process.exitCode = 1;
  }
}
