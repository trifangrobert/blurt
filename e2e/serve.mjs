// Builds and serves a copy of the site in .e2e/site, with its own database and
// uploads. Your local sounds, your preview and your .env files are not used.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), site = path.join(root, '.e2e', 'site');
const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
mkdirSync(site, { recursive: true });
for (const f of ['src', 'public', 'assets', 'package.json', 'next.config.ts', 'tsconfig.json']) {
  rmSync(path.join(site, f), { recursive: true, force: true });
  if (existsSync(path.join(root, f))) cpSync(path.join(root, f), path.join(site, f), { recursive: true });
}
// Only these settings, so nothing here can reach the live database or storage.
const keep = ['PATH', 'HOME', 'TMPDIR', 'CI'];
const env = {
  ...Object.fromEntries(keep.flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : []))),
  NEXT_TELEMETRY_DISABLED: '1',
  SITE_URL: 'http://127.0.0.1:3100',
  SESSION_SECRET: 'only-for-local-browser-checks-0000000000',
  DEV_ADMIN_PASSWORD: 'only-for-browser-checks',
};
const built = spawnSync(process.execPath, [next, 'build'], { cwd: site, env, encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); process.exit(1); }
for (const f of ['.local', '.next/cache/fetch-cache']) rmSync(path.join(site, f), { recursive: true, force: true });
const server = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', '3100'], { cwd: site, env, stdio: 'inherit' });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.kill(s));
server.on('exit', (code) => process.exit(code ?? 0));
