/** In LUFS. -14, as on Spotify and YouTube, was a bit too loud. */
export const TARGET = -16;
/** In dBFS. AAC can end a little above what went in, so this is not 0. */
export const CEILING = -1.5;
// A bigger boost mostly makes noise louder.
const MOST_BOOST = 12;
// How far the limiter may push peaks down. More would change how a sharp sound feels.
const MOST_LIMITING = 4;
// Below this it is close to silence. The meter says -70 when it measured nothing.
const SILENT = -60;

export type Level = { loudness: number; peak: number };

/** Reads the summary that ffmpeg's ebur128 filter prints at the end. */
export function parseLevel(log: string): Level | null {
  const last = (re: RegExp) => { const all = [...log.matchAll(re)].at(-1); return all ? Number(all[1]) : NaN; };
  const loudness = last(/\bI:\s+(-?[\d.]+) LUFS/g), peak = last(/\bPeak:\s+(-?[\d.]+) dBFS/g);
  return Number.isFinite(loudness) && Number.isFinite(peak) ? { loudness, peak } : null;
}
/** One change in dB for the whole sound, so quiet and loud parts keep their difference. */
export function gainFor(l: Level | null): number {
  if (!l || l.loudness < SILENT) return 0;
  return Math.round(Math.min(TARGET - l.loudness, MOST_BOOST, CEILING + MOST_LIMITING - l.peak) * 100) / 100;
}
/** Both options matter: by default this filter raises the level again and delays the sound. */
export const gainFilter = (dB: number) => `volume=${dB}dB,alimiter=limit=${(10 ** (CEILING / 20)).toFixed(4)}:level=disabled:latency=1`;
