import type { Kind } from '@/lib/stats';

const KEY = 'blurt.counted';
// The same person playing a sound again and again counts once an hour.
const AGAIN: Record<Kind, number> = { play: 60 * 60_000, share: 10_000 };

function tooSoon(id: string, kind: Kind): boolean {
  const now = Date.now(), key = `${kind}:${id}`;
  try {
    const all = Object.entries((JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}) as Record<string, number>);
    const recent = Object.fromEntries(all.filter(([, at]) => typeof at === 'number' && at <= now && now - at < AGAIN.play));
    if (now - (recent[key] ?? 0) < AGAIN[kind]) return true;
    localStorage.setItem(KEY, JSON.stringify({ ...recent, [key]: now }));
  } catch {}
  return false;
}
export function count(id: string, kind: Kind) {
  if (tooSoon(id, kind)) return;
  fetch('/api/count', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, kind }) }).catch(() => {});
}
