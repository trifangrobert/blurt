/** Where to go after signing in: only a page on this site, never another site or an API. */
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || next.length > 200 || !/^\/(?![/\\])[^\\\s]*$/.test(next)) return '/';
  const base = 'https://blurt.invalid', url = URL.canParse(next, base) ? new URL(next, base) : null;
  if (!url || url.origin !== base || /^\/(api|media|signin)(\/|$)/.test(url.pathname) || url.pathname.startsWith('//')) return '/';
  return url.pathname + url.search;
}
export const signInUrl = (next: string) => `/signin?next=${encodeURIComponent(next)}`;
