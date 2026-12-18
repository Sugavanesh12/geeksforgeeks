import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rippleBookingFlows as bookingFlows, prepareBooking } from '../../../flows/booking-flows.ts';
import { compare } from '../../compare/src/compare.ts';
import { capture } from './capture.ts';
import { buildBooking, type Recipe } from './build.ts';
import type { Trace } from './types.ts';

export async function runBooking(repo: string, trace: Trace, intentText: string, output: string, recipe: Recipe = buildBooking) {
  await mkdir(output, { recursive: true });
  const artifactDir = await mkdtemp(join(output, 'run-'));
  const options = { repo: resolve(repo), trace, artifactDir, recipe, flows: bookingFlows, prepare: prepareBooking };
  const base = await capture({ ...options, side: 'base' });
  const head = await capture({ ...options, side: 'head' });
  const report = compare({ trace, base, head, intentText, knownRoutes: Object.keys(bookingFlows), artifactDir });
  const path = join(artifactDir, 'report.json');
  await writeFile(path, JSON.stringify(report, null, 2) + '\n');
  return { report, path };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [file, intent = ''] = process.argv.slice(2);
    if (!file) throw Error('Usage: npm run capture:booking -- <trace.json> ["ripple-intent: /route"]');
    const trace = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
    const result = await runBooking(process.cwd(), trace, intent, resolve('test-results/ripple'));
    console.log(result.path);
    process.exitCode = result.report.verdict === 'clear' ? 0 : result.report.verdict === 'review' ? 1 : 2;
  } catch (e) { console.error(e); process.exitCode = 2; }
}
