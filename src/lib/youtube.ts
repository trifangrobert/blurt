import { isVideoId } from '../fetcher/part.ts';

const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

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
/** Every web address in a text. */
export function linksIn(text: string): URL[] {
  return text.trim().split(/\s+/).flatMap((word) => { try { return [new URL(/^https?:\/\//i.test(word) ? word : `https://${word}`)]; } catch { return []; } });
}
/** The video in a link, also when the link sits in other text, the time it starts at, and whether it is a Short. */
export function parseLink(text: string): { id: string; at: number; short: boolean } | null {
  for (const url of linksIn(text)) {
    const path = url.pathname.split('/').filter(Boolean);
    const id = url.hostname === 'youtu.be' ? path[0] : !HOSTS.has(url.hostname) ? null : path[0] === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(path[0]) ? path[1] : null;
    if (isVideoId(id)) return { id, at: parseTime(url.searchParams.get('t') ?? url.searchParams.get('start') ?? '') ?? 0, short: path[0] === 'shorts' };
  }
  return null;
}
