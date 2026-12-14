import contract from '../../../docs/architecture/report.schema.json';
import type {ReportV1} from './report';
import {assetUrl} from './report';

// Interpret the keywords used in the bundled v1 contract, including nested capture records.
interface Schema {
  $ref?: string; anyOf?: Schema[]; type?: string | string[]; enum?: unknown[]; const?: unknown;
  properties?: Record<string, Schema>; required?: string[]; additionalProperties?: boolean;
  items?: Schema; uniqueItems?: boolean; pattern?: string; minimum?: number;
}
function matches(value: unknown, rule: Schema): boolean {
  if (rule.$ref) {
    const key = rule.$ref.split('/').pop() as keyof typeof contract.$defs;
    return matches(value, contract.$defs[key]);
  }
  if (rule.anyOf) return rule.anyOf.some(option => matches(value, option));
  if (rule.enum) return rule.enum.includes(value);
  if ('const' in rule) return value === rule.const;
  if (Array.isArray(rule.type)) return rule.type.some(type => matches(value, {...rule, type}));
  switch (rule.type) {
    case 'object': {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
      const properties = rule.properties ?? {};
      return (rule.required ?? []).every(key => Object.hasOwn(value, key))
        && Object.entries(value).every(([key, item]) =>
          Object.hasOwn(properties, key) ? matches(item, properties[key]) : rule.additionalProperties !== false);
    }
    case 'array': return Array.isArray(value) && value.every(item => matches(item, rule.items!))
      && (!rule.uniqueItems || new Set(value).size === value.length);
    case 'string': return typeof value === 'string' && (!rule.pattern || new RegExp(rule.pattern).test(value));
    case 'number': return typeof value === 'number' && Number.isFinite(value) && value >= (rule.minimum ?? -Infinity);
    case 'integer': return typeof value === 'number' && Number.isInteger(value) && value >= (rule.minimum ?? -Infinity);
    case 'null': return value === null;
    default: return false;
  }
}

export async function loadReport(url: URL): Promise<ReportV1> {
  if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) {
    throw Error('Choose a report hosted with this site.');
  }
  const response = await fetch(url, { redirect: 'error' });
  if (!response.ok) throw Error('The report file could not be opened.');
  const data: unknown = await response.json();
  if (!matches(data, contract.$defs.report)) throw Error('The file does not match the Ripple v1 report format.');
  const report = data as ReportV1;
  if (new Set(report.trace.routes.map(r => r.route)).size !== report.trace.routes.length) {
    throw Error('The report lists an affected route more than once.');
  }
  return report;
}

// Compare full PNG bytes only for candidates that could repeat a visual finding.
// Missing assets and unexpected server responses receive no identity.
export async function visualEvidenceIds(report: ReportV1, url: URL) {
  const candidates = Map.groupBy(report.findings.filter(f => f.signal === 'visual'),
    f => JSON.stringify([f.route, f.classification, f.kind, f.detail, f.changedPixels]));
  const paths = new Set<string>();
  for (const group of candidates.values()) {
    if (group.length < 2) continue;
    for (const f of group) for (const path of [f.baseEvidence, f.headEvidence]) if (path) paths.add(path);
  }
  const ids = new Map<string, number>();
  const images = new Map<number, {bytes:Uint8Array; id:number}[]>();
  for (const path of paths) {
    const src = assetUrl(path, url);
    if (!src) continue;
    try {
      const response = await fetch(src, {redirect:'error'});
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (![137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n)) continue;
      const bucket = images.get(bytes.length) ?? [];
      const match = bucket.find(other => bytes.every((n,i) => n === other.bytes[i]));
      const id = match?.id ?? ids.size;
      if (!match) bucket.push({bytes, id});
      images.set(bytes.length, bucket);
      ids.set(path, id);
    } catch { /* Leave unverifiable screenshots as separate findings. */ }
  }
  return ids;
}
