import contract from '../../../docs/architecture/report.schema.json';
import {assetUrl, type ReportV1} from './report';
import {safeAsset} from '../../../packages/contracts/src/report-summary.ts';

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
  return validateReport(data);
}

function validateReport(data: unknown): ReportV1 {
  if (!matches(data, contract.$defs.report)) throw Error('The file does not match the Ripple v1 report format.');
  const report = data as ReportV1;
  if (new Set(report.trace.routes.map(r => r.route)).size !== report.trace.routes.length) {
    throw Error('The report lists an affected route more than once.');
  }
  return report;
}

export interface ReportSource {
  report: ReportV1;
  rawUrl: string;
  asset: (path: string | null) => string | null;
  read: (path: string) => Promise<Uint8Array>;
  close: () => void;
}

export async function hostedReport(url: URL): Promise<ReportSource> {
  const report = await loadReport(url);
  return {report, rawUrl: url.href, close() {},
    asset: path => assetUrl(path, url),
    read: async path => {
      const response = await fetch(new URL(path, url), {redirect: 'error'});
      if (!response.ok) throw Error('Image unavailable');
      return new Uint8Array(await response.arrayBuffer());
    }};
}

export async function folderReport(files: File[]): Promise<ReportSource> {
  const reports = files.filter(file => file.name === 'report.json');
  if (!reports.length) throw Error('No report.json found. Select the extracted report folder.');
  if (reports.length > 1) throw Error('Multiple reports found. Select the folder for one run.');
  const document = reports[0];
  const prefix = document.webkitRelativePath.slice(0, -document.name.length);
  const limit = 64 * 1024 * 1024;
  if (document.size > limit) throw Error('Report exceeds the 64 MiB artifact limit.');
  const report = validateReport(JSON.parse(await document.text()));
  const references = new Set<string>();
  for (const side of Object.values(report.captures)) {
    for (const point of side.checkpoints) references.add(point.screenshot);
  }
  for (const finding of report.findings) {
    const paths = [finding.diffImage, finding.previews?.before, finding.previews?.after];
    if (finding.signal === 'visual') paths.push(finding.baseEvidence, finding.headEvidence);
    for (const path of paths) if (path != null) references.add(path);
  }
  if ([...references].some(path => !safeAsset(path))) throw Error('The report contains an unsafe image path.');
  const selected = new Map(files.map(file => [file.webkitRelativePath, file]));
  const images = new Map<string, File>();
  let size = document.size;
  for (const path of references) {
    const file = selected.get(prefix + path);
    if (!file) throw Error('Missing image: ' + path + '. Extract the entire report ZIP.');
    size += file.size;
    if (size > limit) throw Error('Report exceeds the 64 MiB artifact limit.');
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (![137,80,78,71,13,10,26,10].every((n,i) => header[i] === n)) throw Error('Invalid PNG: ' + path);
    images.set(path, file);
  }
  const urls = new Map<string,string>();
  const rawUrl = URL.createObjectURL(document.slice(0, document.size, 'application/json'));
  return {report, rawUrl,
    read: async path => new Uint8Array(await images.get(path)!.arrayBuffer()),
    asset: path => {
      if (!path || !images.has(path)) return null;
      if (!urls.has(path)) {
        const file = images.get(path)!;
        urls.set(path, URL.createObjectURL(file.slice(0, file.size, 'image/png')));
      }
      return urls.get(path)!;
    },
    close() {
      URL.revokeObjectURL(rawUrl);
      for (const url of urls.values()) URL.revokeObjectURL(url);
    }};
}
