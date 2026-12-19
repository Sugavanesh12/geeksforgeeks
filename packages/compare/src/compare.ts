import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import pixelmatch from 'pixelmatch';
import { PNG } from './png.ts';
import {writePreviews} from './previews.ts';
import type { Capture, Checkpoint, Trace } from '../../runner/src/types.ts';

type Signal = 'visual' | 'axe' | 'request' | 'console' | 'route';
type Finding = { route: string; checkpoint: string | null; signal: Signal; kind: 'added' | 'removed' | 'changed'; classification: 'intended' | 'possible-side-effect'; detail: string; baseEvidence: string | null; headEvidence: string | null; diffImage: string | null; changedPixels: number | null; previews?: {before:string; after:string} };

function parseIntent(text: string, routes: Set<string>) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(s => /^ripple-intent\b/.test(s));
  if (!lines.length) return { status: 'missing', route: null };
  if (lines.length > 1) return { status: 'duplicate', route: null };
  const route = /^ripple-intent:\s*(\/\S*)$/.exec(lines[0])?.[1];
  if (!route) return { status: 'malformed', route: null };
  return routes.has(route) ? { status: 'valid', route } : { status: 'unknown', route: null };
}
function image(dir: string, path: string) {
  if (!/^assets\/[\w-]+\.png$/.test(path)) throw Error('Invalid screenshot path');
  return PNG.sync.read(readFileSync(join(dir, path)));
}
function multiset(records: Record<string, unknown>[]) {
  const entries = new Map<string, number>();
  for (const { count = 1, ...row } of records) {
    const key = JSON.stringify(row, Object.keys(row).sort());
    entries.set(key, (entries.get(key) ?? 0) + Number(count));
  }
  return entries;
}

export function compare({ trace, base, head, intentText = '', knownRoutes = [], artifactDir }: {
  trace: Trace; base: Capture; head: Capture; intentText?: string; knownRoutes?: string[]; artifactDir: string;
}) {
  const intent = parseIntent(intentText, new Set([...knownRoutes, ...trace.routes.map(r => r.route)]));
  const findings: Finding[] = [];
  const diagnostics = [...base.errors, ...head.errors].map(({ message, nextAction }) => ({ message, nextAction }));
  const problem = (message: string) => diagnostics.push({ message, nextAction: 'Inspect coverage and rerun the affected flow.' });
  const index = (side: 'base' | 'head', capture: Capture) => {
    const points = new Map<string, Checkpoint>();
    if (capture.side !== side || capture.revision !== trace[side]) {
      problem('Capture does not match ' + side + ' revision'); return points;
    }
    for (const cp of capture.checkpoints) {
      const key = JSON.stringify([cp.flowRoute ?? cp.route, cp.id]);
      if (points.has(key)) problem('Duplicate checkpoint ' + key);
      points.set(key, cp);
      try { image(artifactDir, cp.screenshot); } catch { problem('Unreadable screenshot ' + cp.screenshot); }
    }
    for (const r of trace.routes.filter(r => r.existsOn === 'both' || r.existsOn === side)) {
      const row = capture.coverage.find(c => c.route === r.route);
      if (row?.status !== 'passed' || !row.required.length) problem(side + ' ' + r.route + ' ' + (row?.status ?? 'not checked'));
      else for (const id of row.required) if (!points.has(JSON.stringify([r.route, id]))) problem('Missing ' + side + ' checkpoint ' + id + ' for ' + r.route);
    }
    return points;
  };
  const before = index('base', base), after = index('head', head);
  function finding(route: string, checkpoint: string | null, signal: Signal, left: string | null, right: string | null, detail: string) {
    const f: Finding = {
      route, checkpoint, signal, baseEvidence: left, headEvidence: right, detail,
      kind: left === null ? 'added' : right === null ? 'removed' : 'changed', classification: intent.route === route ? 'intended' : 'possible-side-effect', diffImage: null, changedPixels: null
    };
    findings.push(f); return f;
  }
  for (const r of trace.routes) if (r.existsOn !== 'both') {
    finding(r.route, null, 'route', r.existsOn === 'base' ? r.route : null, r.existsOn === 'head' ? r.route : null, 'Route presence changed');
  }
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(key), b = after.get(key);
    if (!a || !b) {
      const point = (a ?? b)!;
      if (trace.routes.some(r => r.route === (point.flowRoute ?? point.route) && r.existsOn === 'both')) problem('Unpaired checkpoint ' + key);
      continue;
    }
    if (a.route !== b.route) {
      problem('Checkpoint displayed different routes ' + key + ': ' + a.route + ' → ' + b.route);
      continue;
    }
    try {
      const left = image(artifactDir, a.screenshot), right = image(artifactDir, b.screenshot);
      const observed = a.observation && b.observation && a.observation.label === b.observation.label
        && a.observation.value !== b.observation.value
        ? a.observation.label + ': ' + a.observation.value + ' → ' + b.observation.value : '';
      if (left.width !== right.width || left.height !== right.height) {
        const dimensions = `Dimensions changed from ${left.width}×${left.height} to ${right.width}×${right.height}`;
        finding(a.route, a.id, 'visual', a.screenshot, b.screenshot, [observed, dimensions].filter(Boolean).join(' · '));
      } else {
        const diff = new PNG({ width: left.width, height: left.height });
        // Identical Chromium builds can rasterize edge pixels one RGB level apart.
        const pixels = pixelmatch(left.data, right.data, diff.data, left.width, left.height, { threshold: 0.01, includeAA: true });
        if (pixels || observed) {
          const f = finding(a.route, a.id, 'visual', a.screenshot, b.screenshot, observed || pixels + ' pixels changed');
          f.changedPixels = pixels;
          if (pixels) {
            const hash = createHash('sha256').update(key).digest('hex');
            f.diffImage = 'assets/diff-' + hash + '.png';
            writeFileSync(join(artifactDir, f.diffImage), PNG.sync.write(diff));
            f.previews = writePreviews(artifactDir, hash, left, right, diff, a.observation, b.observation);
          }
        }
      }
    } catch (e) { problem('Image comparison failed for ' + key + ': ' + String(e)); }
    for (const [field, signal] of [['requests', 'request'], ['consoleErrors', 'console'], ['violations', 'axe']] as const) {
      const entries = (point: Checkpoint) => Map.groupBy(
        point[field] as (Record<string, unknown> & {route?: string})[],
        record => record.route ?? point.route);
      const beforeRoutes = entries(a), afterRoutes = entries(b);
      const withoutRoute = ({route: _route, ...record}: Record<string, unknown>) => record;
      for (const route of new Set([...beforeRoutes.keys(), ...afterRoutes.keys()])) {
        const left = multiset((beforeRoutes.get(route) ?? []).map(withoutRoute));
        const right = multiset((afterRoutes.get(route) ?? []).map(withoutRoute));
        for (const record of new Set([...left.keys(), ...right.keys()])) {
          const l = left.get(record) ?? 0, r = right.get(record) ?? 0;
          if (l !== r) finding(route, a.id, signal, l ? l + ' × ' + record : null, r ? r + ' × ' + record : null, 'Occurrence count ' + l + ' → ' + r);
        }
      }
    }
  }
  const incomplete = diagnostics.length > 0 || base.status !== 'complete' || head.status !== 'complete';
  const verdict = incomplete ? 'incomplete' : findings.some(f => f.classification === 'possible-side-effect') ? 'review' : 'clear';
  return { schemaVersion: 1, trace, intent, captures: { base, head }, findings, verdict, diagnostics };
}
