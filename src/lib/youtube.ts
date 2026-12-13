// Shared by the browser and the server.
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const ID = /^[\w-]{11}$/;
export const isVideoId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);

/** Seconds, from 83, 1:23, 1:02:03 or 1m23s. */
export function parseTime(text: string): number | null {
  const t = text.trim().toLowerCase(), units = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
  let seconds: number;
  if (t && units) seconds = Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0);
  else if (/^\d+(:[0-5]?\d){1,2}$/.test(t)) seconds = t.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  else return null;
  return seconds < 86_400 ? seconds : null;
}
export function showTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds)), two = (n: number) => String(n).padStart(2, '0');
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
/** The video in a link, also when the link sits in other text, and the time it starts at. */
export function parseLink(text: string): { id: string; at: number } | null {
  for (const word of text.trim().split(/\s+/)) {
    let url: URL;
    try { url = new URL(/^https?:\/\//i.test(word) ? word : `https://${word}`); } catch { continue; }
    const path = url.pathname.split('/').filter(Boolean);
    const id = url.hostname === 'youtu.be' ? path[0] : !HOSTS.has(url.hostname) ? null : path[0] === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(path[0]) ? path[1] : null;
    if (isVideoId(id)) return { id, at: parseTime(url.searchParams.get('t') ?? url.searchParams.get('start') ?? '') ?? 0 };
  }
  return null;
}
