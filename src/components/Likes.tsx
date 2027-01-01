'use client';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { LikeState } from '@/lib/likes';
import type { Kind, Stats } from '@/lib/stats';
import { count as send } from './count';

// Hearts saved on this device before likes needed an account.
const OLD = 'blurt.favorites', WANTED = 'blurt.wanted', WANTED_FOR = 15 * 60_000;
type Api = { signedIn: boolean; /** May change this sound. */ canEdit: (id: string) => boolean; liked: (id: string) => boolean; count: (id: string) => number; stats: (id: string) => Stats; heard: (id: string, kind: Kind) => void; toggle: (id: string) => Promise<boolean>; ask: (id?: string) => void };
const Context = createContext<Api | null>(null);
export const useLikes = () => useContext(Context)!;

function stored(key: string): unknown { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } }
function forget(key: string) { try { localStorage.removeItem(key); } catch {} }

export function Likes({ state, children }: { state: LikeState; children: ReactNode }) {
  const router = useRouter(), path = usePathname();
  // Taps not yet part of what the server sent.
  const [taps, setTaps] = useState<Record<string, boolean>>({});
  // Counted here since the server sent its numbers.
  const [extra, setExtra] = useState<Record<string, Stats>>({});
  const busy = useRef(new Set<string>()), dialog = useRef<HTMLDialogElement>(null), wanted = useRef<string | undefined>(undefined);

  useEffect(() => setTaps((t) => Object.fromEntries(Object.entries(t).filter(([id]) => busy.current.has(id)))), [state]);
  useEffect(() => setExtra({}), [state]);

  // After signing in: add the sound whose heart was tapped, and this device's old hearts.
  useEffect(() => {
    if (!state.signedIn) return;
    const old = stored(OLD), want = stored(WANTED) as { id?: unknown; at?: unknown } | null;
    const tapped = want && typeof want.id === 'string' && typeof want.at === 'number' && Date.now() - want.at < WANTED_FOR ? want.id : null;
    forget(WANTED);
    const ids = [...(Array.isArray(old) ? old : []), ...(tapped ? [tapped] : [])];
    if (!ids.length) { forget(OLD); return; }
    fetch('/api/likes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }).then((res) => {
      if (!res.ok) return;
      forget(OLD); router.refresh();
      if (tapped) document.getElementById(`sound-${tapped}`)?.scrollIntoView({ block: 'center' });
    }, () => {});
  }, [state.signedIn, router]);

  const onServer = useCallback((id: string) => state.liked.includes(id), [state]);
  const liked = (id: string) => taps[id] ?? onServer(id);
  const count = (id: string) => Math.max(0, (state.counts[id] ?? 0) + Number(liked(id)) - Number(onServer(id)));
  async function toggle(id: string) {
    if (busy.current.has(id)) return true;
    busy.current.add(id);
    const on = !liked(id);
    setTaps((t) => ({ ...t, [id]: on }));
    const res = await fetch(`/api/likes/${id}`, { method: on ? 'PUT' : 'DELETE' }).catch(() => null);
    busy.current.delete(id);
    if (res?.ok) { router.refresh(); return true; }
    setTaps((t) => { const { [id]: _, ...rest } = t; return rest; });
    // Signed out meanwhile.
    if (res?.status === 401) { ask(id); return true; }
    return false;
  }
  const stats = (id: string): Stats => ({ plays: (state.stats[id]?.plays ?? 0) + (extra[id]?.plays ?? 0), shares: (state.stats[id]?.shares ?? 0) + (extra[id]?.shares ?? 0) });
  async function heard(id: string, kind: Kind) {
    if (!(await send(id, kind))) return;
    setExtra((x) => ({ ...x, [id]: { plays: (x[id]?.plays ?? 0) + Number(kind === 'play'), shares: (x[id]?.shares ?? 0) + Number(kind === 'share') } }));
  }
  function ask(id?: string) { wanted.current = id; dialog.current?.showModal(); }
  function go() { if (wanted.current) try { localStorage.setItem(WANTED, JSON.stringify({ id: wanted.current, at: Date.now() })); } catch {} }
  const next = encodeURIComponent(path);
  return (
    <Context value={{ signedIn: state.signedIn, canEdit: (id) => state.editable === 'all' || state.editable.includes(id), liked, count, stats, heard, toggle, ask }}>
      {children}
      <dialog ref={dialog} className="ask" aria-labelledby="ask-title" onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div>
          <p className="lead" id="ask-title">Sign in to like sounds</p>
          <p>Your likes stay with you on all your devices.</p>
          <a className="btn primary" href={state.direct ? `/api/auth/google?next=${next}` : `/signin?next=${next}`} onClick={go}>Sign in with Google</a>
          <button className="btn" onClick={() => dialog.current?.close()}>Not now</button>
        </div>
      </dialog>
    </Context>
  );
}
