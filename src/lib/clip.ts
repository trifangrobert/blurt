import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ffmpeg } from './convert';
import { onVercel } from './env';
import { findPart } from './sidx';

/** Its message is shown to the person. */
export class NoClip extends Error {}

// Installed by pixi, or by scripts/yt-dlp.mjs on Vercel. YT_DLP points to another one.
const program = () => process.env.YT_DLP || (onVercel() ? path.join(process.cwd(), '.yt-dlp', 'yt-dlp') : path.join(process.cwd(), '.pixi', 'envs', 'default', 'bin', 'yt-dlp'));
// On Vercel the build fails without it.
export const canClip = () => onVercel() || existsSync(program());

type Found = { url: string; http_headers?: Record<string, string>; /** YouTube refuses the sound before this moment. */ available_at?: number | null; is_live?: boolean | null };
const HEAD_BYTES = 128 * 1024, MAX_PART_BYTES = 8 * 1024 * 1024, MAX_WAIT_MS = 20_000;

/** Asks YouTube where the sound of a video is. Nothing is downloaded yet. */
function find(video: string): Promise<Found> {
  const args = ['--ignore-config', '--no-playlist', '--no-cache-dir', '--quiet', '--no-warnings', '--retries', '0', '--extractor-retries', '0', '--socket-timeout', '10',
    '--use-extractors', 'youtube', '--js-runtimes', `node:${process.execPath}`, '-f', '140/ba[ext=m4a][protocol=https][audio_channels<=2]',
    '--print', '%(.{url,http_headers,available_at,is_live})j', '--', `https://www.youtube.com/watch?v=${video}`];
  return new Promise((resolve, reject) => {
    // Its own group, so the programs it starts stop with it. And none of our settings, which hold secrets.
    const p = spawn(program(), args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: tmpdir(), TMPDIR: tmpdir() } as unknown as NodeJS.ProcessEnv });
    let out = '', err = '';
    const timer = setTimeout(() => { try { process.kill(-p.pid!, 'SIGKILL'); } catch {} }, 30_000);
    p.stdout.on('data', (d) => { if (out.length < 100_000) out += d; });
    p.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(reason(err));
      try { resolve(JSON.parse(out) as Found); } catch { reject(new Error(`yt-dlp printed something else: ${out.slice(0, 200)}`)); }
    });
  });
}
function reason(log: string): Error {
  if (/confirm your age|age.restricted/i.test(log)) return new NoClip('YouTube only shows that video to signed-in adults.');
  if (/not a bot|HTTP Error (403|429)/i.test(log)) { console.error('YouTube refused', log.trim()); return new NoClip(BLOCKED); }
  if (/live event|premieres? in/i.test(log)) return new NoClip(LIVE);
  if (/private video|unavailable|not available|removed|members.only/i.test(log) && !/format is not available/i.test(log)) return new NoClip('That video is private or not available.');
  return new Error(`yt-dlp: ${log.trim()}`);
}
const BLOCKED = 'YouTube is not allowing this right now. Try again later, or upload a file.', LIVE = 'Live videos do not work. Choose one that has ended.';

/** Only ever from YouTube's own file servers, also when one sends us on to another. */
async function ask(at: Found, range: string): Promise<Response> {
  let url = new URL(at.url);
  for (let hops = 0; hops < 5; hops++) {
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.googlevideo.com')) throw new Error(`unexpected address: ${url.hostname}`);
    const res = await fetch(url, { headers: { ...at.http_headers, Range: range }, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!next) return res;
    await res.body?.cancel();
    url = new URL(next, url);
  }
  throw new Error('sent on too many times');
}
async function bytes(at: Found, from: number, to: number): Promise<Buffer> {
  const res = await ask(at, `bytes=${from}-${to - 1}`);
  if (res.status === 403 || res.status === 429) { console.error('YouTube refused the sound', res.status); throw new NoClip(BLOCKED); }
  // Anything else could be the whole file.
  if (res.status !== 206) { await res.body?.cancel(); throw new Error(`YouTube sent ${res.status}`); }
  return Buffer.from(await res.arrayBuffer());
}

/** A part of a YouTube video's sound, as M4A. Downloads only that part. */
export async function clip(video: string, start: number, end: number): Promise<Buffer> {
  const found = await find(video);
  if (found.is_live) throw new NoClip(LIVE);
  const wait = (found.available_at ?? 0) * 1000 - Date.now() + 500;
  if (wait > MAX_WAIT_MS) throw new NoClip(BLOCKED);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  const head = await bytes(found, 0, HEAD_BYTES), part = findPart(head, start, end);
  if (!part) throw new NoClip('The video ends before that.');
  if (part.to - part.from > MAX_PART_BYTES) throw new Error('part too large');
  const media = await bytes(found, part.from, part.to);
  const dir = await mkdtemp(path.join(tmpdir(), 'blurt-clip-')), file = path.join(dir, 'in'), out = path.join(dir, 'out.m4a');
  try {
    await writeFile(file, Buffer.concat([head.subarray(0, part.header), media]));
    await ffmpeg(['-protocol_whitelist', 'file', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2', '-i', file, '-map', '0:a:0', '-vn', '-ss', (start - part.starts).toFixed(3), '-t', String(end - start),
      '-ac', '2', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-f', 'ipod', out], 30_000);
    return await readFile(out);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
