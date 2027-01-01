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

/** Nothing is played first to find its length, so this is checked while fetching. */
export const MAX_TIKTOK_SECONDS = 300;
/** A post's number, or the code of a short link with where it is from: 'vm/ZMabc'. Never a whole address. */
export const isTikTok = (v: unknown): v is string => typeof v === 'string' && /^(\d{15,20}|(vm|vt|t)\/[A-Za-z0-9]{5,20})$/.test(v);

/** As for TikToks: only known once it is here. */
export const MAX_REEL_SECONDS = 300;
/** The code in a reel's or post's address. Most have 11 characters, and only private posts far more. */
export const isInstagram = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{8,14}$/.test(v);

export type Want = Part | { tiktok: string } | { instagram: string };
export function readWant(v: unknown): Want | null {
  const { tiktok, instagram } = (v ?? {}) as Record<string, unknown>;
  if (tiktok !== undefined) return isTikTok(tiktok) ? { tiktok } : null;
  if (instagram !== undefined) return isInstagram(instagram) ? { instagram } : null;
  return readPart(v);
}
