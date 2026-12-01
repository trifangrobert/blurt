'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { matches } from '@/lib/slug';
import type { Sound } from '@/lib/types';
import { CloseIcon, SearchIcon } from './icons';
import { decode, PadPlayer } from './padPlayer';

type Loaded = AudioBuffer | 'failed';
// Not instanceof: the server draws this too, and has no AudioBuffer.
const ready = (l: Loaded | undefined): l is AudioBuffer => l !== undefined && l !== 'failed';

/** `sounds` is everything to choose from; the first `size` are on the pads. Nothing is remembered. */
export function Pads({ sounds, size }: { sounds: Sound[]; size: number }) {
  const [pads, setPads] = useState(() => sounds.slice(0, size));
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({}), asked = useRef(new Set<string>());
  // One entry per tap: the same pad can play several times at once.
  const [playing, setPlaying] = useState<{ n: number; id: string }[]>([]), taps = useRef(0);
  const [editing, setEditing] = useState(false), [slot, setSlot] = useState<number | null>(null), [query, setQuery] = useState('');
  const player = useRef<PadPlayer | null>(null), dialog = useRef<HTMLDialogElement>(null);

  function load(s: Sound) {
    if (asked.current.has(s.id)) return;
    asked.current.add(s.id);
    decode(s.m4aUrl).then((b) => setLoaded((l) => ({ ...l, [s.id]: b })), () => { asked.current.delete(s.id); setLoaded((l) => ({ ...l, [s.id]: 'failed' })); });
  }
  useEffect(() => { pads.forEach(load); }, [pads]);
  useEffect(() => {
    const p = new PadPlayer();
    player.current = p;
    const hide = () => { if (document.hidden) stopAll(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); p.close(); };
  }, []);

  function stopAll() { player.current?.stopAll(); setPlaying([]); }
  // Opening focuses the list, not the search box: that would bring up the keyboard.
  function tap(i: number) {
    const s = pads[i];
    if (editing) { setSlot(i); setQuery(''); dialog.current?.showModal(); dialog.current?.focus(); return; }
    const sound = loaded[s.id];
    if (sound === 'failed') { setLoaded(({ [s.id]: _, ...rest }) => rest); load(s); }
    if (!ready(sound)) { player.current?.wake(); return; }
    const n = ++taps.current;
    setPlaying((p) => [...p, { n, id: s.id }]);
    player.current?.play(n, sound, () => setPlaying((p) => p.filter((x) => x.n !== n)));
  }
  function choose(s: Sound) {
    // A sound that is already on another pad changes places.
    setPads((all) => { const at = all.findIndex((p) => p.id === s.id), next = [...all]; if (at >= 0) next[at] = all[slot!]; next[slot!] = s; return next; });
    dialog.current?.close();
  }
  const shown = sounds.filter((s) => matches(`${s.title} ${s.author ?? ''}`, query.trim()));
  return (
    <>
      <div className="pad-bar">
        <button className="btn" disabled={!playing.length} onClick={stopAll}>Stop</button>
        <button className="btn" aria-pressed={editing} onClick={() => { stopAll(); setEditing(!editing); }}>{editing ? 'Done' : 'Change pads'}</button>
      </div>
      <div className={`pads${editing ? ' editing' : ''}`} style={{ '--rows': Math.ceil(pads.length / 3) } as CSSProperties} role="group" aria-label={editing ? 'Choose a pad to change' : 'Pads'}>
        {pads.map((s, i) => {
          const sound = loaded[s.id], mine = playing.filter((p) => p.id === s.id);
          return (
            <button key={i} className={`pad c${Math.floor(i / 3) % 4}`} data-on={mine.length > 0 || undefined} aria-busy={!sound} data-failed={sound === 'failed' || undefined}
              aria-label={editing ? `Change ${s.title}` : s.title}
              onContextMenu={(e) => e.preventDefault()}
              // On touching, not on lifting the finger: anything later feels slow.
              onPointerDown={(e) => { if (!editing && e.button === 0) tap(i); }}
              onPointerUp={() => { if (!editing) player.current?.wake(); }}
              // Keyboards and screen readers send a click without a pointer.
              onClick={(e) => { if (editing || e.detail === 0) tap(i); else player.current?.wake(); }}>
              <span>{s.title}</span>
              {ready(sound) && mine.map(({ n }) => <i key={n} style={{ animationDuration: `${sound.duration}s` }} />)}
            </button>
          );
        })}
      </div>
      <dialog ref={dialog} className="ask pick" tabIndex={-1} aria-label="Choose a sound" onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div>
          <div className="pick-head">
            <label className="search"><SearchIcon /><input type="search" placeholder="Search sounds" aria-label="Search sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
            <button className="close" aria-label="Close" onClick={() => dialog.current?.close()}><CloseIcon /></button>
          </div>
          <ul>{shown.map((s) => <li key={s.id}><button aria-pressed={slot !== null && pads[slot]?.id === s.id} onClick={() => choose(s)}>{s.title}</button></li>)}</ul>
          {!shown.length && <p className="hint">No sounds match.</p>}
        </div>
      </dialog>
    </>
  );
}
