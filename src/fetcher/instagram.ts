import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NoClip, run } from './clip.ts';
import { MAX_REEL_SECONDS } from './part.ts';

const MAX_DOWNLOAD = '30M';
// The site takes 4 MB at most, so longer ones get a lower quality.
const MAX_BITS = 3.6 * 1024 * 1024 * 8, BEST = 192;
const BLOCKED = 'Instagram is not allowing this right now. Try again later, or upload a file.';
const SILENT = 'That reel has no sound.', LONG = `That reel is too long. They can be at most ${MAX_REEL_SECONDS / 60} minutes.`;

function reason(log: string): Error {
  // First, because this one also mentions the login page.
  if (/rate.limit|HTTP Error (401|403|429)/i.test(log)) { console.error('Instagram refused', log); return new NoClip(BLOCKED); }
  // Instagram answers the same for a hidden post and for one that never existed.
  if (/empty media response|available to everyone|certain audiences|log ?in|logged.in|registered users|restricted/i.test(log)) { console.error('Instagram refused', log); return new NoClip('Instagram only shows that to people who are signed in, or it was removed. You can upload a file instead.'); }
  if (/no video in this post|no video formats|format is not available/i.test(log)) return new NoClip('That post has no video.');
  return new Error(`yt-dlp: ${log}`);
}
const silent = (e: Error): never => { throw /matches no streams/i.test(e.message) ? new NoClip(SILENT) : e; };
const INPUT = ['-nostdin', '-v', 'error', '-y', '-protocol_whitelist', 'file,pipe', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2', '-i'];

/** The whole sound of a reel, as M4A. Without an account, so only what everyone can see. */
export async function instagram(code: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), 'blurt-clip-')), file = path.join(dir, 'in'), out = path.join(dir, 'out.m4a'), ffmpeg = process.env.FFMPEG || 'ffmpeg';
  try {
    // The sound alone when there is one. Of a post with several videos, the first.
    await run(process.env.YT_DLP || 'yt-dlp', ['--ignore-config', '--no-playlist', '--no-cache-dir', '--no-warnings', '--retries', '0', '--extractor-retries', '0', '--socket-timeout', '10',
      '--use-extractors', 'instagram', '-I', '1', '-f', 'ba/b', '--fixup', 'never', '--max-filesize', MAX_DOWNLOAD, '--no-part', '--no-mtime', '-o', file, '--', `https://www.instagram.com/p/${code}/`], 60_000).catch((e: Error) => { throw reason(e.message); });
    // It skips what is too large without calling that an error.
    if (!(await stat(file).catch(() => null))?.size) throw new NoClip(LONG);
    // Instagram does not say how long it is, so it is measured: too long is refused, never cut short.
    const said = await run(ffmpeg, [...INPUT, file, '-map', '0:a:0', '-c', 'copy', '-progress', 'pipe:1', '-f', 'null', '-'], 15_000).catch(silent);
    const seconds = Number(/.*out_time_us=(\d+)/s.exec(said)?.[1]) / 1_000_000;
    if (!(seconds > 0)) throw new Error('could not measure the sound');
    if (seconds > MAX_REEL_SECONDS + 1) throw new NoClip(LONG);
    await run(ffmpeg, [...INPUT, file, '-map', '0:a:0', '-vn', '-ac', '2', '-c:a', 'aac', '-b:a', `${Math.min(BEST, Math.floor(MAX_BITS / seconds / 1000))}k`, '-movflags', '+faststart', '-f', 'ipod', out], 45_000);
    return await readFile(out);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
