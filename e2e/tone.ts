import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseLevel } from '../src/lib/loudness.ts';
import { wav } from '../src/lib/wav.ts';

export type Tone = { seconds: number; from: number; to?: number; volume?: number };
export const RATE = 32_000;
/** Generated, so no real sounds are needed. */
export function tone({ seconds, from, to = from, volume = 0.5 }: Tone, rate = RATE) {
  const data = new Float32Array(Math.round(seconds * rate));
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = volume * Math.sin(phase) * Math.min(1, i / 64, (data.length - i) / 64);
    phase += (2 * Math.PI * (from + ((to - from) * i) / data.length)) / rate;
  }
  return data;
}
export const toneFile = (t: Tone, rate = RATE, channels = 1) => Buffer.from(wav(Array(channels).fill(tone(t, rate)), rate));

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static') as string;
function run<T>(input: Buffer, args: (file: string, out: string) => string[], result: (out: string, log: string) => T): T {
  const dir = mkdtempSync(path.join(tmpdir(), 'blurt-e2e-')), file = path.join(dir, 'in'), out = path.join(dir, 'out');
  try {
    writeFileSync(file, input);
    const r = spawnSync(ffmpeg, ['-nostdin', '-hide_banner', '-y', ...args(file, out)], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr);
    return result(out, r.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** The same sound in another format. */
export const converted = (input: Buffer, ...args: string[]) => run(input, (f, out) => ['-i', f, ...args, out], (out) => readFileSync(out));
export const level = (input: Buffer) => run(input, (f) => ['-i', f, '-af', 'ebur128=peak=sample:framelog=quiet', '-f', 'null', '-'], (_, log) => parseLevel(log)!);
/** One channel, as numbers between -1 and 1. */
export const samples = (input: Buffer) => run(input, (f, out) => ['-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', out], (out) => { const b = readFileSync(out); return [...new Float32Array(b.buffer, b.byteOffset, b.length >> 2)]; });
