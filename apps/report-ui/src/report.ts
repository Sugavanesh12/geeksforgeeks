import {reportSummary, safeAsset} from '../../../packages/contracts/src/report-summary.ts';
import type {ReportV1, Finding, TracePath, Route, Side} from '../../../packages/contracts/src/report-summary.ts';
export type {ReportV1} from '../../../packages/contracts/src/report-summary.ts';

export function assetUrl(path: string | null, reportUrl: URL): string | null {
  if (!safeAsset(path)) return null;
  return new URL(path, reportUrl).href;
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

export function overview(report: ReportV1, imageIds: ReadonlyMap<string, number> = new Map()) {
  const summary = reportSummary(report, imageIds);
  const {checked, affected, unchecked, errors, unexpected, intended, screens, incomplete} = summary;
  const routes = summary.routes.map((route, index) => ({...route, paths:impactPaths(report.trace.routes[index])}));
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
