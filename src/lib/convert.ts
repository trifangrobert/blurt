import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';
import { CARD, renderCard } from './card';
import type { Crop } from './crop';
import { gainFilter, gainFor, parseLevel } from './loudness';
import { MAX_SECONDS, TOO_LONG, type Step } from './limits';
import { peaks } from './waveform';

export class BadAudio extends Error {}

const RATE = 44_100, CHANNELS = 2, BYTES_PER_SECOND = RATE * CHANNELS * 2;
// Only real media containers; never playlists or other formats that can open more files.
// ffmpeg reads MP4, M4A and MOV with one demuxer, listed under all its names.
const FORMATS = 'mp3,wav,ogg,mov,mp4,m4a,3gp,3g2,mj2';

/** Gives back the end of what ffmpeg printed. */
function ffmpeg(args: string[], timeoutMs: number, log = 'error'): Promise<string> {
  const bin = ffmpegStatic as unknown as string | null;
  if (!bin) throw new Error('ffmpeg binary not found');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ['-nostdin', '-hide_banner', '-v', log, '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'], env: {} as NodeJS.ProcessEnv });
    let err = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.stderr!.on('data', (d) => { err = (err + d).slice(-4000); });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve(err); else reject(new Error(`ffmpeg ${signal ?? code}: ${err.trim()}`));
    });
  });
}

export type Converted = { m4a: Buffer; mp4: Buffer; image: Buffer; durationMs: number; /** Only the kept part, lossless, when something was cut away. */ cropped: Buffer | null };

/** Makes the files again from the stored one, which is FLAC when it was cropped. `even` is whether to even out the loudness. */
export async function remake(stored: Buffer, title: string, even: boolean): Promise<Converted> {
  return work(stored, title, null, () => {}, true, even);
}
/** Keeps a part of the stored one. */
export const trim = (stored: Buffer, title: string, crop: Crop, even: boolean): Promise<Converted> => work(stored, title, crop, () => {}, true, even);
export const convert = (original: Buffer, title: string, crop: Crop | null, onStep: (s: Step) => void = () => {}): Promise<Converted> => work(original, title, crop, onStep, false, true);

async function work(original: Buffer, title: string, crop: Crop | null, onStep: (s: Step) => void, ours: boolean, even: boolean): Promise<Converted> {
  const dir = await mkdtemp(path.join(tmpdir(), 'blurt-'));
  const f = (n: string) => path.join(dir, n);
  try {
    onStep('reading');
    await writeFile(f('in'), original);
    // Tiny fades, so cutting in the middle of a sound does not click.
    const cut = crop ? ['-af', `atrim=start=${crop.start.toFixed(6)}:end=${crop.end.toFixed(6)},asetpts=PTS-STARTPTS,afade=t=in:d=0.005,afade=t=out:st=${(crop.end - crop.start - 0.005).toFixed(6)}:d=0.005`] : [];
    try {
      await ffmpeg(['-protocol_whitelist', 'file', '-format_whitelist', ours ? `${FORMATS},flac` : FORMATS, '-i', f('in'), '-map', '0:a:0', '-vn', ...cut, '-t', String(MAX_SECONDS + 1),
        '-ac', String(CHANNELS), '-ar', String(RATE), '-f', 's16le', f('pcm')], 30_000);
    } catch (e) {
      console.error('decode failed', e);
      throw new BadAudio('That file could not be read. Use MP3, M4A, WAV, OGG, MP4 or MOV.');
    }
    const pcm = await readFile(f('pcm'));
    const seconds = pcm.length / BYTES_PER_SECOND;
    if (seconds < 0.1) throw new BadAudio('That sound is empty or too short.');
    if (seconds > MAX_SECONDS + 0.5) throw new BadAudio(TOO_LONG);

    const from = (name: string) => ['-f', 's16le', '-ar', String(RATE), '-ac', String(CHANNELS), '-i', f(name)];
    const aac = ['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
    // What we keep stays as loud as it was, so the target can change later.
    if (crop) await ffmpeg([...from('pcm'), '-c:a', 'flac', '-f', 'flac', f('cropped')], 30_000);
    onStep('card');
    await writeFile(f('card.png'), await renderCard(title, peaks(pcm, 46)));
    const d = seconds.toFixed(3);
    onStep('audio');
    let raw = from('pcm');
    if (even) {
      // The meter needs 0.4 seconds, so short sounds are measured repeated.
      const repeat = seconds < 1 ? ['-stream_loop', String(Math.ceil(2 / seconds))] : [];
      const gain = gainFor(parseLevel(await ffmpeg([...repeat, ...raw, '-af', 'ebur128=peak=sample:framelog=quiet', '-f', 'null', '-'], 30_000, 'info')));
      if (gain) {
        await ffmpeg([...raw, '-af', gainFilter(gain), '-ar', String(RATE), '-ac', String(CHANNELS), '-f', 's16le', f('even')], 30_000);
        raw = from('even');
      }
    }
    await ffmpeg([...raw, ...aac, '-f', 'ipod', f('out.m4a')], 30_000);
    await ffmpeg(['-i', f('card.png'), '-frames:v', '1', '-q:v', '4', '-update', '1', f('out.jpg')], 15_000);
    onStep('video');
    await ffmpeg([...raw, '-loop', '1', '-framerate', '30', '-i', f('card.png'), '-filter_complex',
      `color=c=0x141413:s=8x${CARD.waveHeight}:r=30[head];[1:v][head]overlay=x='${CARD.left}+${CARD.width}*t/${d}':y=${CARD.waveTop},format=yuv420p[v]`,
      '-map', '[v]', '-map', '0:a', '-t', d, '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '24', ...aac, f('out.mp4')], 120_000);
    const [m4a, mp4, image] = await Promise.all([readFile(f('out.m4a')), readFile(f('out.mp4')), readFile(f('out.jpg'))]);
    return { m4a, mp4, image, cropped: crop ? await readFile(f('cropped')) : null, durationMs: Math.round(seconds * 1000) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
