/** A part of a YouTube video, in seconds. Shared by the site and the fetcher. */
export type Part = { video: string; start: number; end: number };
/** Videos up to this long are taken whole. */
export const MAX_WHOLE_SECONDS = 120;
export const isVideoId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{11}$/.test(v);

/** Null when it is anything else. The player rounds a video's length, so one second more is fine. */
export function readPart(v: unknown): Part | null {
  const { video, start, end } = (v ?? {}) as Record<string, unknown>;
  return isVideoId(video) && typeof start === 'number' && typeof end === 'number' && start >= 0 && end < 86_400 && end - start >= 1 && end - start <= MAX_WHOLE_SECONDS + 1 ? { video, start, end } : null;
}
