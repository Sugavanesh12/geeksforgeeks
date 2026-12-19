import {hostedReport, sha256, type ReportSource} from './load-report';

const repository = 'sugavanesh12/ripple';
const api = 'https://api.github.com/repos/' + repository;
const positive = (value: number) => Number.isSafeInteger(value) && value > 0;
const sha = /^[a-f0-9]{40}$/;
const digest = /^[a-f0-9]{64}$/;

interface Pull {
  number: number;
  state: string;
  body: string | null;
  head: {sha: string; ref: string; repo: {full_name: string} | null};
  base: {sha: string; ref: string; repo: {full_name: string}};
}
interface Run {
  id: number;
  run_number: number;
  run_attempt: number;
  head_sha: string;
  head_branch: string;
  head_repository: {full_name: string} | null;
  pull_requests: {number: number}[];
  status: string;
  conclusion: string | null;
}
interface Published {
  pr: number;
  run: number;
  attempt?: number;
  head?: string;
  base?: string;
  bodyDigest?: string;
  files: Record<string, string>;
}
export type CurrentEvidence = {message: string} | {source: ReportSource; pr: number};

async function fresh(url: string | URL) {
  return fetch(url, {cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000)});
}
async function github<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fresh(api + path);
  } catch {
    throw Error('GitHub could not be reached to verify current PR evidence.');
  }
  if (!response.ok) throw Error('GitHub could not verify current PR evidence (HTTP ' + response.status + ').');
  return response.json();
}

export async function currentEvidence(base: string): Promise<CurrentEvidence> {
  let pr: Pull | undefined;
  for (let page = 1; page <= 5; page++) {
    const pulls = await github<Pull[]>('/pulls?state=open&base=main&sort=created&direction=desc&per_page=100&page=' + page);
    if (!Array.isArray(pulls)) throw Error('GitHub returned an invalid pull request list.');
    pr = pulls.find(p => p.state === 'open' && p.base.ref === 'main'
      && p.base.repo.full_name.toLowerCase() === repository && p.head.repo?.full_name.toLowerCase() === repository);
    if (pr || pulls.length < 100) break;
    if (page === 5) throw Error('The current pull request could not be verified within the search limit.');
  }
  if (!pr) return {message: 'No qualifying open pull requests.'};
  if (!positive(pr.number) || !sha.test(pr.base.sha) || !sha.test(pr.head.sha) || typeof pr.head.ref !== 'string'
    || (pr.body !== null && typeof pr.body !== 'string')) throw Error('GitHub returned invalid pull request details.');

  const number = pr.number;
  const query = new URLSearchParams({event:'pull_request', head_sha:pr.head.sha, branch:pr.head.ref, per_page:'100'});
  const runs = await github<{total_count: number; workflow_runs: Run[]}>('/actions/workflows/ripple.yml/runs?' + query);
  if (!Array.isArray(runs.workflow_runs) || !Number.isSafeInteger(runs.total_count) || runs.total_count > runs.workflow_runs.length) {
    throw Error('The latest Ripple run could not be verified.');
  }
  const latest = runs.workflow_runs.filter(run => run.head_sha === pr.head.sha && run.head_branch === pr.head.ref
    && run.head_repository?.full_name.toLowerCase() === repository
    && (!run.pull_requests.length || run.pull_requests.some(p => p.number === number)))
    .sort((a, b) => b.run_number - a.run_number)[0];
  if (!latest || latest.status !== 'completed') return {message: 'Waiting for Ripple to finish checking PR #' + number + '.'};
  if (!latest.pull_requests.some(p => p.number === number) || !positive(latest.id) || !positive(latest.run_attempt)) {
    throw Error('GitHub could not confirm the latest Ripple run belongs to PR #' + number + '.');
  }
  if (latest.conclusion !== 'success') return {message: 'The latest Ripple run for PR #' + number + ' did not succeed.'};

  const response = await fresh(new URL('reports/index.json', base));
  const waiting = {message: 'Waiting for current evidence for PR #' + number + ' to be published.'};
  if (response.status === 404) return waiting;
  if (!response.ok) throw Error('The published evidence index could not be opened.');
  const index: Published[] = await response.json();
  if (!Array.isArray(index) || index.length > 20 || index.some(entry => !entry || !positive(entry.pr))
    || new Set(index.map(entry => entry.pr)).size !== index.length) throw Error('The published evidence index is invalid.');
  const entry = index.find(item => item.pr === number);
  const bodyDigest = await sha256(new TextEncoder().encode(pr.body ?? ''));
  if (!entry || entry.run !== latest.id || entry.attempt !== latest.run_attempt || entry.head !== pr.head.sha
    || entry.base !== pr.base.sha || entry.bodyDigest !== bodyDigest) return waiting;
  if (!entry.files || !digest.test(entry.files['report.json'])) throw Error('The published report checksum is missing.');
  const source = await hostedReport(new URL('reports/pr-' + number + '/report.json', base), entry.files);
  if (source.report.trace.head !== pr.head.sha) throw Error('The published evidence belongs to a different revision.');
  return {source, pr: number};
}
