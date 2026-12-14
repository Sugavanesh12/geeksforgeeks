type Side = 'base' | 'head';
type TracePath = { side: Side; changedFile: string; edges: {from: string; via: string; to: string}[] };
type Route = {route: string; existsOn: Side | 'both'; paths: TracePath[]};
type Capture = {
  side: Side; revision: string; status: 'complete' | 'incomplete';
  coverage: {route: string; status: 'passed' | 'not checked' | 'error'; required: string[]}[];
  checkpoints: {route: string; id: string; screenshot: string; observation?: {label:string; value:string}}[];
  errors: {route: string | null; message: string; nextAction: string}[];
};
type Finding = {
  classification: 'intended' | 'possible-side-effect'; route: string; checkpoint: string | null;
  signal: 'visual' | 'request' | 'console' | 'axe' | 'route'; kind: string; detail: string;
  baseEvidence: string | null; headEvidence: string | null; diffImage: string | null;
  previews?: {before:string; after:string};
  changedPixels?: number | null;
};
export interface ReportV1 {
  schemaVersion: 1;
  trace: {base: string; head: string; mode: 'affected' | 'all'; routes: Route[];
    changedFiles: {path: string; oldPath: string | null; status: string}[];
    unresolved: {file: string; reason: string}[]};
  intent: {status: string; route: string | null};
  verdict: 'clear' | 'review' | 'incomplete';
  findings: Finding[];
  captures: Record<Side, Capture>;
  diagnostics: {message: string; nextAction: string}[];
}

export function assetUrl(path: string | null, reportUrl: URL): string | null {
  if (!path || !/^assets\/[\w-]+\.png$/.test(path) || path.trim() !== path) return null;
  return new URL(path, reportUrl).href;
}

function routeCoverage(report: ReportV1, route: Route) {
  const sides: Side[] = route.existsOn === 'both' ? ['base', 'head'] : [route.existsOn];
  const states = sides.map(side => {
    const capture = report.captures[side];
    const rows = capture.coverage.filter(row => row.route === route.route);
    if (capture.side !== side || capture.revision !== report.trace[side] || rows.length > 1) return 'error';
    const row = rows[0];
    if (!row || row.status === 'not checked') return 'not checked';
    if (row.status === 'error' || !row.required.length) return 'error';
    const points = capture.checkpoints.filter(point => point.route === route.route).map(point => point.id);
    return row.required.every(id => points.includes(id)) && new Set(points).size === points.length ? 'checked' : 'error';
  });
  if (states.includes('error')) return 'error';
  return states.includes('not checked') ? 'not checked' : 'checked';
}

function impactPaths(route: Route) {
  const unique = new Map<string, { path: TracePath; sides: Set<Side> }>();
  for (const path of route.paths) {
    const key = JSON.stringify([path.changedFile, path.edges]);
    const match = unique.get(key);
    if (match) match.sides.add(path.side);
    else unique.set(key, { path, sides: new Set([path.side]) });
  }
  return [...unique.values()].map(({path, sides}) => ({
    ...path, revision: sides.size === 2 ? 'Base and head' : sides.has('head') ? 'Head only' : 'Base only'
  }));
}

const quantity = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's');

type RawRecord = {number: number; finding: Finding};
type Change = Finding & {raw: RawRecord[]};

function requestEndpoint(f: Finding) {
  if (f.signal !== 'request' || !['added','removed'].includes(f.kind)) return;
  const evidence = f.kind === 'added' ? f.headEvidence : f.baseEvidence;
  const match = evidence?.match(/^\d+ × (.+)$/s);
  if (!match) return;
  try {
    const request = JSON.parse(match[1]);
    if (typeof request?.method === 'string' && typeof request.pathAndQuery === 'string') {
      return {method: request.method, url: request.pathAndQuery};
    }
  } catch { /* Unrecognized evidence stays separate. */ }
  return;
}

function changesFor(report: ReportV1, imageIds: ReadonlyMap<string, number>) {
  const rows: RawRecord[] = report.findings.map((finding, index) => ({finding, number:index+1}));
  const requests = new Map<string, RawRecord[]>();
  for (const row of rows) {
    const f = row.finding, endpoint = requestEndpoint(f);
    if (!endpoint) continue;
    const key = JSON.stringify([f.route, f.checkpoint, f.classification, endpoint.method, endpoint.url]);
    const group = requests.get(key) ?? [];
    group.push(row);
    requests.set(key, group);
  }
  const replacements = new Map<RawRecord, Change>();
  const consumed = new Set<RawRecord>();
  for (const pair of requests.values()) {
    if (pair.length !== 2) continue;
    const removed = pair.find(r => r.finding.kind === 'removed');
    const added = pair.find(r => r.finding.kind === 'added');
    if (!removed || !added) continue;
    const endpoint = requestEndpoint(removed.finding)!;
    replacements.set(pair[0], {...removed.finding, kind:'changed', detail:endpoint.method + ' ' + endpoint.url,
      headEvidence:added.finding.headEvidence, raw:pair});
    consumed.add(pair[1]);
  }
  const changes: Change[] = [];
  const pictures = new Map<string, Change>();
  for (const row of rows) {
    if (consumed.has(row)) continue;
    const f = row.finding;
    const change = replacements.get(row) ?? {...f, raw:[row]};
    const before = imageIds.get(f.baseEvidence ?? ''), after = imageIds.get(f.headEvidence ?? '');
    if (f.signal === 'visual' && before !== undefined && after !== undefined) {
      const key = JSON.stringify([f.route, f.classification, f.kind, f.detail, f.changedPixels, before, after]);
      const previous = pictures.get(key);
      if (previous) { previous.raw.push(row); continue; }
      pictures.set(key, change);
    }
    changes.push(change);
  }
  return changes;
}

export function overview(report: ReportV1, imageIds: ReadonlyMap<string, number> = new Map()) {
  const routes = report.trace.routes.map(route => ({
    url: route.route, status: routeCoverage(report, route), paths: impactPaths(route)
  }));
  const affected = routes.length;
  const errors = routes.filter(route => route.status === 'error').length;
  const checked = routes.filter(route => route.status === 'checked').length;
  const unchecked = affected - checked - errors;
  const changes = changesFor(report, imageIds);
  const unexpected = changes.filter(f => f.classification === 'possible-side-effect');
  const intended = changes.filter(f => f.classification === 'intended');
  const screens = new Set(unexpected.map(f => f.route)).size;
  const incomplete = report.verdict === 'incomplete' || checked !== affected || report.diagnostics.length > 0
    || Object.values(report.captures).some(c => c.status === 'incomplete' || c.errors.length > 0)
    || (report.verdict === 'review' && !unexpected.length);
  const parts = [];
  if (screens) parts.push(screens === 1 ? '1 screen has a possible side effect' : screens + ' screens have possible side effects');
  else if (incomplete && intended.length) parts.push(quantity(intended.length, 'intended difference'));
  if (incomplete) parts.push('Check incomplete');
  const failure = Object.values(report.captures).flatMap(c => c.errors)[0];
  const partial = routes.find(r => r.status !== 'checked');
  const mismatch = failure?.message.match(/^Expected:\s*(.+)\r?\nReceived:\s*(.+)$/m);
  const cause = mismatch ? 'The flow expected ' + mismatch[1].trim() + ' and received ' + mismatch[2].trim() + '.'
    : failure?.message.split('\n')[0];
  const reason = failure ? [failure.route, cause].filter(Boolean).join(' · ')
    : report.diagnostics[0]?.message ?? (partial ? partial.url + ' · ' + partial.status : 'The runner reported incomplete coverage.');
  const hasObservation = (f: Finding) => f.signal === 'visual' && report.captures.head.checkpoints.some(
    p => p.route === f.route && p.id === f.checkpoint && p.observation);
  unexpected.sort((a,b) => Number(hasObservation(b)) - Number(hasObservation(a)));
  const findings = [...unexpected, ...intended];
  const groups = Array.from(Map.groupBy(findings, f => f.route), ([url, records]) => {
    const possible = records.filter(f => f.classification === 'possible-side-effect').length;
    const step = /\/step-(\d+)$/.exec(url);
    return {url, records, possible, intended: records.length - possible,
      description: quantity(records.length, 'change') + ' on ' + (step ? 'step ' + step[1] : url)};
  });
  const branches = routes.map(route => {
    const group = groups.find(g => g.url === route.url);
    const change = group?.possible ? 'Possible side effect' : group?.intended ? 'Changed on intended route, please review'
      : route.status !== 'checked' || incomplete ? 'Check incomplete' : 'No change';
    return {...route, change};
  });
  const sources = report.trace.changedFiles.map(file => {
    const matches = (name: string) => name === file.path || name === file.oldPath;
    const reasons = report.trace.unresolved.filter(u => matches(u.file)).map(u => u.reason);
    const targets = branches.map(route => ({...route, paths: route.paths.filter(p => matches(p.changedFile))}))
      .filter(route => route.paths.length || (report.trace.mode === 'all' && reasons.length));
    return {file, reasons, targets};
  });
  const otherRoutes = branches.filter(r => !sources.some(s => s.targets.some(t => t.url === r.url)));
  return { affected, checked, unchecked, errors, routes, incomplete,
    reason: incomplete ? reason : '',
    headline: parts.join(' · ') || 'No side effects found',
    findings, groups, sources, otherRoutes,
    otherReasons: report.trace.unresolved.filter(u => !sources.some(s => u.file === s.file.path || u.file === s.file.oldPath)),
    intended: intended.length, unexpected: unexpected.length
  };
}
