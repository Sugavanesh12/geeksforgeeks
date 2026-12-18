import type {ReportV1} from './report';
import {overview} from './report';

export function screenCards(report: ReportV1, view: ReturnType<typeof overview>) {
  return view.routes.map(route => {
    const records = view.groups.find(group => group.url === route.url)?.records ?? [];
    const possible = records.some(record => record.classification === 'possible-side-effect');
    const status = possible ? 'Possible side effect' : route.status !== 'checked' ? 'Not checked'
      : records.length ? 'Changed on intended route, please review' : 'No change';
    const sides = (['base','head'] as const).map(side => ({
      side, points: report.captures[side].checkpoints.filter(p => p.route === route.url)
    }));
    const preview = records.find(f => f.previews) ?? records.find(f => f.signal === 'visual');
    const reason = Object.values(report.captures).flatMap(c => c.errors)
      .find(e => e.route === route.url || e.route === null)?.message;
    return {...route, records, status, possible, sides,
      before: preview?.previews?.before ?? preview?.baseEvidence ?? sides[0].points[0]?.screenshot,
      after: preview?.previews?.after ?? preview?.headEvidence ?? sides[1].points[0]?.screenshot,
      difference: preview?.detail ?? records[0]?.detail,
      reason: route.status === 'checked' ? '' : reason ?? ('Coverage for this screen was recorded as ' + route.status + '.')};
  });
}
