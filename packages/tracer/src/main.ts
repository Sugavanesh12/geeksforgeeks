import { trace } from './trace.ts';

try {
  const [baseSha,headSha,...inventory] = process.argv.slice(2);
  if (!baseSha || !headSha || inventory.some(path=>!path.startsWith('/'))) {
    throw new Error('Usage: npm run trace -- <base> <head> [fallback-route ...]');
  }
  console.log(JSON.stringify(trace({repo:process.cwd(),baseSha,headSha,routeInventory:inventory}),null,2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode=2;
}
