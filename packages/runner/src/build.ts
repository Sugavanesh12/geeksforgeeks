import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { readFile, realpath, symlink } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import type { AddressInfo } from 'node:net';

const exec = promisify(execFile);
export type Recipe = (repo: string, revision: string, checkout: string) => Promise<string>;

export async function buildBooking(repo: string, revision: string, checkout: string, installedModules?: string) {
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(revision)) throw Error('Expected immutable Git SHA');
  const options = { windowsHide: true, timeout: 180000, maxBuffer: 8 * 1024 * 1024 };
  await exec('git', ['clone', '--quiet', '--no-hardlinks', '--no-checkout', '--', repo, checkout], options);
  await exec('git', ['-C', checkout, 'checkout', '--quiet', '--detach', revision], options);
  const npm = process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  const build = { ...options, cwd: checkout, env: { ...process.env, CI: '1', NG_BUILD_MAX_WORKERS: '1' } };
  if (installedModules) {
    await symlink(installedModules, join(checkout, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  } else {
    await exec(process.execPath, [npm, 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline'], build);
  }
  try {
    await exec(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'build', 'booking'], build);
  } catch (error) {
    const failure = error as Error & { code?: string | number; signal?: string; stdout?: string; stderr?: string };
    const output = (failure.stderr?.trim() || failure.stdout?.trim() || failure.message).slice(-2000);
    throw new Error(`Booking build failed (${failure.signal ?? failure.code ?? 'unknown exit'}). ${output}`);
  }
  return join(checkout, 'dist/booking/browser');
}

const mime: Record<string, string> = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

export async function serve(directory: string) {
  const root = await realpath(directory);
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      const asset = extname(path) ? path : '/index.html';
      const file = await realpath(resolve(root, '.' + asset));
      if (!file.startsWith(root + sep)) throw Error('Invalid asset');
      const bytes = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  return {
    origin: 'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    close: () => new Promise<void>((ok, fail) => { server.close(e => e ? fail(e) : ok()); server.closeAllConnections(); }),
  };
}
