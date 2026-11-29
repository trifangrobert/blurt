/** Rate limit per address, in memory only. */
export function limiter(most: number, perMs: number, size = 5000) {
  const seen = new Map<string, { n: number; until: number }>();
  return (who: string, now = Date.now()): boolean => {
    const s = seen.get(who);
    if (s && s.until > now) return ++s.n <= most;
    if (seen.size >= size) {
      for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
      if (seen.size >= size) return false;
    }
    seen.set(who, { n: 1, until: now + perMs });
    return true;
  };
}
