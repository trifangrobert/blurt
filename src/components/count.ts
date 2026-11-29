import type { Kind } from '@/lib/stats';

// A double tap is one share.
const SHARE_GAP = 10_000;
const shared = new Map<string, number>();

/** True when it was counted. */
export async function count(id: string, kind: Kind): Promise<boolean> {
  if (kind === 'share') {
    const now = Date.now();
    if (now - (shared.get(id) ?? -Infinity) < SHARE_GAP) return false;
    shared.set(id, now);
  }
  const res = await fetch('/api/count', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, kind }) }).catch(() => null);
  return res?.ok ?? false;
}
