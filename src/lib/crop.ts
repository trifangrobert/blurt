import { MAX_SECONDS } from './limits.ts';

export type Crop = { start: number; end: number };
export const MIN_SECONDS = 0.2;
/** A little over the limit is accepted, so a 30 second file does not need cropping. */
export const LONGEST = MAX_SECONDS + 0.5;

const round = (n: number) => Math.round(n * 1000) / 1000;
export const wholeOrFirstPart = (seconds: number): Crop => ({ start: 0, end: seconds > LONGEST ? MAX_SECONDS : seconds });
export const isCropped = (c: Crop, seconds: number) => c.start > 0.005 || c.end < seconds - 0.005;

/** Moves one edge. The other edge follows when the part would get too long or too short. */
export function moveEdge(c: Crop, edge: 'start' | 'end', to: number, seconds: number): Crop {
  const most = seconds > LONGEST ? MAX_SECONDS : seconds, least = Math.min(MIN_SECONDS, seconds);
  if (edge === 'start') {
    const start = Math.min(Math.max(0, to), seconds - least);
    return { start: round(start), end: round(Math.min(Math.max(c.end, start + least), start + most, seconds)) };
  }
  const end = Math.max(Math.min(seconds, to), least);
  return { start: round(Math.max(Math.min(c.start, end - least), end - most, 0)), end: round(end) };
}
/** From an upload: null when nothing was cropped, 'invalid' when it makes no sense. */
export function parseCrop(start: unknown, end: unknown): Crop | null | 'invalid' {
  if (start === null && end === null) return null;
  const number = (v: unknown) => (typeof v === 'string' && /^\d{1,6}(\.\d{1,6})?$/.test(v) ? Number(v) : NaN);
  const c = { start: number(start), end: number(end) };
  // Written so that NaN fails too.
  return c.end - c.start >= MIN_SECONDS - 0.001 && c.end - c.start <= LONGEST + 0.001 ? c : 'invalid';
}
