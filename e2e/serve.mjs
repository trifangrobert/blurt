// Builds a copy of the site in .e2e and serves it once per suite, each with its own
// database and uploads. Your local sounds, your preview and your .env files are not used.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, openSync, rmSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ADMIN_SUB, FETCHERS, GOOGLE, PORTS, SECRET } from './site.ts';

const root = path.resolve(import.meta.dirname, '..'), build = path.join(root, '.e2e', 'site');
const next = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const copy = (from, to, files) => {
  mkdirSync(to, { recursive: true });
  for (const f of files) {
    rmSync(path.join(to, f), { recursive: true, force: true });
    if (existsSync(path.join(from, f))) cpSync(path.join(from, f), path.join(to, f), { recursive: true, filter: (p) => !p.startsWith(path.join(from, '.next', 'cache')), verbatimSymlinks: true });
  }
};
// Only these settings, so nothing here can reach the live database or storage.
const env = {
  ...Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'CI'].flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : []))),
  NEXT_TELEMETRY_DISABLED: '1',
  SESSION_SECRET: SECRET, GOOGLE_CLIENT_ID: GOOGLE.id, GOOGLE_CLIENT_SECRET: GOOGLE.secret, ADMIN_GOOGLE_ID: ADMIN_SUB,
  FETCHER_SECRET: SECRET,
};
copy(root, build, ['src', 'public', 'assets', 'package.json', 'next.config.ts', 'tsconfig.json']);
const built = spawnSync(process.execPath, [next, 'build'], { cwd: build, env, encoding: 'utf8' });
if (built.status !== 0) { console.error(built.stdout, built.stderr); process.exit(1); }

const servers = Object.entries(PORTS).map(([suite, port]) => {
  const dir = path.join(root, '.e2e', suite);
  rmSync(dir, { recursive: true, force: true });
  copy(build, dir, ['.next', 'public', 'assets', 'package.json', 'next.config.ts']);
  return spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: dir, stdio: ['ignore', 'ignore', openSync(path.join(root, '.e2e', `${suite}.log`), 'w')],
    env: { ...env, FETCHER_URL: `http://127.0.0.1:${FETCHERS[suite]}`, SITE_URL: `http://127.0.0.1:${port}`, NODE_OPTIONS: `--import ${pathToFileURL(path.join(import.meta.dirname, 'google.mjs'))}` },
  });
});
// Gets sounds from videos, with stand-ins for yt-dlp and YouTube's files. TikTok only needs the first.
for (const port of new Set(Object.values(FETCHERS))) servers.push(spawn(process.execPath, [path.join(root, 'src', 'fetcher', 'server.ts')], {
  stdio: ['ignore', 'ignore', openSync(path.join(root, '.e2e', `fetcher-${port}.log`), 'w')],
  env: { PATH: env.PATH, FETCHER_SECRET: SECRET, FETCHER_PORT: String(port), YT_DLP: path.join(import.meta.dirname, 'yt-dlp.mjs'), FFMPEG: createRequire(import.meta.url)('ffmpeg-static'), NODE_OPTIONS: `--import ${pathToFileURL(path.join(import.meta.dirname, 'google.mjs'))}` },
}));
const end = (code) => { for (const s of servers) s.kill(); process.exit(code); };
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => end(0));
for (const s of servers) s.on('exit', (code) => end(code ?? 1));
for (const port of Object.values(PORTS)) while (!(await fetch(`http://127.0.0.1:${port}/privacy`).catch(() => null))?.ok) await new Promise((r) => setTimeout(r, 100));
// Playwright waits for this one.
createServer((_, res) => res.end('ready')).listen(3099, '127.0.0.1');
