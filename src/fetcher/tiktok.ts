import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NoClip, run } from './clip.ts';
import { MAX_TIKTOK_SECONDS } from './part.ts';

const MAX_DOWNLOAD = '30M';
// The site takes 4 MB at most, so longer ones get a lower quality. TikTok's own sound is about 65 kbit/s.
const MAX_BITS = 3.6 * 1024 * 1024 * 8, BEST = 192;

const page = (post: string) => {
  const [kind, code] = post.split('/');
  return !code ? `https://www.tiktok.com/@_/video/${post}` : kind === 't' ? `https://www.tiktok.com/t/${code}/` : `https://${kind}.tiktok.com/${code}/`;
};
function reason(log: string): Error {
  // A short link that leads nowhere ends at the home page.
  if (/no suitable extractor|unsupported url/i.test(log)) return new NoClip('That link does not lead to a TikTok video.');
  // TikTok also says the address is blocked when a post was removed or never existed.
  if (/ip address is blocked|not available, status|private|permission|log ?in|comfortable for some/i.test(log)) { console.error('TikTok refused', log); return new NoClip('That TikTok is private, removed or not available.'); }
  if (/format is not available|no video formats/i.test(log)) return new NoClip(SILENT);
  if (/HTTP Error (403|429)/i.test(log)) { console.error('TikTok refused', log); return new NoClip('TikTok is not allowing this right now. Try again later, or upload a file.'); }
  return new Error(`yt-dlp: ${log}`);
}
const SILENT = 'That TikTok has no sound.', LONG = `That TikTok is too long. They can be at most ${MAX_TIKTOK_SECONDS / 60} minutes.`;

/** The whole sound of a TikTok, as M4A. */
export async function tiktok(post: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), 'blurt-clip-')), file = path.join(dir, 'in'), out = path.join(dir, 'out.m4a');
  try {
    // The smallest video has the same sound. The separate "audio" can be the original song instead of what
    // is heard, so it is only used for posts with pictures, which have nothing else.
    const said = await run(process.env.YT_DLP || 'yt-dlp', ['--ignore-config', '--no-playlist', '--no-cache-dir', '--no-warnings', '--retries', '0', '--extractor-retries', '0', '--socket-timeout', '10',
      '--use-extractors', 'tiktok,vm.tiktok', '-f', 'b[acodec!=none]', '-S', '+size,+br', '--no-simulate', '--print', 'pre_process:%(duration)s', '--match-filters', `duration<=?${MAX_TIKTOK_SECONDS}`,
      '--max-filesize', MAX_DOWNLOAD, '--no-part', '--no-mtime', '-o', file, '--', page(post)], 60_000).catch((e: Error) => { throw reason(e.message); });
    // It skips what is too long or too large without calling that an error.
    if (!(await stat(file).catch(() => null))?.size) throw new NoClip(LONG);
    const seconds = Number(said.trim().split('\n')[0]) || MAX_TIKTOK_SECONDS, rate = Math.min(BEST, Math.floor(MAX_BITS / seconds / 1000));
    await run(process.env.FFMPEG || 'ffmpeg', ['-nostdin', '-v', 'error', '-y', '-protocol_whitelist', 'file', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,mp3', '-i', file, '-map', '0:a:0', '-vn', '-t', String(MAX_TIKTOK_SECONDS + 1),
      '-ac', '2', '-c:a', 'aac', '-b:a', `${rate}k`, '-movflags', '+faststart', '-f', 'ipod', out], 45_000).catch((e: Error) => { throw /matches no streams/i.test(e.message) ? new NoClip(SILENT) : e; });
    return await readFile(out);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
