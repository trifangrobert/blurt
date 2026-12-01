'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { MIN_SECONDS } from '@/lib/crop';
import { EFFECTS, type Effect } from '@/lib/effects';
import { MAX_MASHUP_SECONDS } from '@/lib/limits';
import { matches } from '@/lib/slug';
import type { PadSet, PadSound } from '@/lib/presetList';
import { wav } from '@/lib/wav';
import { giveFile } from './handoff';
import { CloseIcon, RecordIcon, SearchIcon } from './icons';
import { Recording, Result, type Block } from './MashupStrip';
import { decode, mix, PadPlayer } from './padPlayer';
import { keepOnly, remixed } from './remix';
import { BARS, barsOf } from './Waveform';

// Less than this is a tap with an unsteady finger.
const DRAG = 8;
type Drag = { from: number; to: number | null; x: number; y: number };
type Mashup = { file: File; seconds: number; levels: number[] };
// The same sound can be on several pads, each with its own effect.
type Pad = { sound: PadSound; effect: Effect };
type Loaded = AudioBuffer | 'failed';
// Not instanceof: the server draws this too, and has no AudioBuffer.
const ready = (l: Loaded | undefined): l is AudioBuffer => l !== undefined && l !== 'failed';

const named = (f: Effect) => f[0].toUpperCase() + f.slice(1);

// A color per row and a shade per column, so every pad's blocks can be told apart.
const color = (i: number) => `c${Math.floor(i / 3) % 4} s${i % 3}`;

/** The first `size` sounds of a set are on the pads, and every sound of every set can be chosen. Nothing is remembered. */
export function Pads({ sets, size, canAdd }: { sets: PadSet[]; size: number; canAdd: boolean }) {
  const router = useRouter();
  // Each set keeps its own changes while the page is open.
  const [arranged, setArranged] = useState(() => Object.fromEntries(sets.map((s) => [s.id, s.sounds.slice(0, size).map((sound): Pad => ({ sound, effect: 'normal' }))])));
  const [set, setSet] = useState(sets[0].id), pads = arranged[set];
  const setPads = (change: (all: Pad[]) => Pad[]) => setArranged((a) => ({ ...a, [set]: change(a[set]) }));
  const sounds = sets.flatMap((s) => s.sounds);
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({}), asked = useRef(new Set<string>());
  // One entry per tap: the same pad can play several times at once.
  const [playing, setPlaying] = useState<{ n: number; pad: number; seconds: number }[]>([]), taps = useRef(0);
  // Painting: taps put `brush` on pads. The switch turns all effects off without forgetting them.
  const [painting, setPainting] = useState(false), [brush, setBrush] = useState<Effect>('fast'), [effectsOn, setEffectsOn] = useState(true);
  const anyEffect = pads.some((p) => p.effect !== 'normal');
  const [editing, setEditing] = useState(false), [slot, setSlot] = useState<number | null>(null), [query, setQuery] = useState('');
  // While changing: one pad dragged onto another.
  const grid = useRef<HTMLDivElement>(null), press = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null), [drag, setDrag] = useState<Drag | null>(null);
  // The ref is what taps look at: two fingers can tap before the page is drawn again.
  const take = useRef<{ from: number | null; blocks: Block[] } | null>(null), [recording, setRecording] = useState<'on' | 'mixing' | null>(null);
  const [from, setFrom] = useState<number | null>(null), [mashup, setMashup] = useState<Mashup | null>(null), [note, setNote] = useState('');
  const now = useCallback(() => player.current?.now() ?? 0, []);
  const player = useRef<PadPlayer | null>(null), dialog = useRef<HTMLDialogElement>(null);

  function load(s: PadSound) {
    if (asked.current.has(s.id)) return;
    asked.current.add(s.id);
    decode(s.m4aUrl).then((b) => setLoaded((l) => ({ ...l, [s.id]: b })), () => { asked.current.delete(s.id); setLoaded((l) => ({ ...l, [s.id]: 'failed' })); });
  }
  useEffect(() => { pads.forEach((p) => load(p.sound)); }, [pads]);
  useEffect(() => {
    const p = new PadPlayer();
    player.current = p;
    const hide = () => { if (document.hidden) { if (take.current) finish.current(); else stopAll(); } };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); p.close(); };
  }, []);

  // Made before the tap, one sound at a time, so the first tap is not late.
  useEffect(() => {
    const waiting = pads.filter((p) => p.effect !== 'normal');
    for (const [id, b] of Object.entries(loaded)) if (ready(b)) keepOnly(b, waiting.filter((p) => p.sound.id === id).map((p) => p.effect));
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      const p = waiting.shift(), b = p && loaded[p.sound.id];
      if (p && ready(b)) remixed(b, p.effect);
      if (waiting.length) timer = setTimeout(next, 0);
    };
    timer = setTimeout(next, 0);
    return () => clearTimeout(timer);
  }, [pads, loaded]);

  function stopAll() { player.current?.stopAll(); setPlaying([]); }
  // Opening focuses the list, not the search box: that would bring up the keyboard.
  function tap(i: number) {
    const { sound: s, effect } = pads[i];
    let use = effectsOn ? effect : 'normal';
    if (editing) { setSlot(i); setQuery(''); dialog.current?.showModal(); dialog.current?.focus(); return; }
    if (painting) {
      // Again takes it off.
      use = effect === brush ? 'normal' : brush;
      setPads((all) => all.map((p, k) => (k === i ? { ...p, effect: use } : p)));
      setEffectsOn(true);
    }
    const sound = loaded[s.id];
    if (sound === 'failed') { setLoaded(({ [s.id]: _, ...rest }) => rest); load(s); }
    if (!ready(sound)) { player.current?.wake(); return; }
    const buffer = remixed(sound, use);
    const n = ++taps.current;
    setPlaying((p) => [...p, { n, pad: i, seconds: buffer.duration }]);
    const heard = player.current!.play(n, buffer, () => setPlaying((p) => p.filter((x) => x.n !== n)));
    const t = take.current;
    if (!t) return;
    // The first tap starts the clock, so there is no silence before it.
    if (t.from === null) { t.from = heard.at; setFrom(heard.at); }
    t.blocks.push({ tap: heard, color: color(i) });
  }
  function record() {
    stopAll();
    player.current?.wake();
    take.current = { from: null, blocks: [] };
    setFrom(null); setMashup(null); setNote(''); setPainting(false); setRecording('on');
  }
  async function end() {
    const t = take.current;
    if (!t) return;
    take.current = null;
    const until = now();
    stopAll();
    if (t.from === null) return setRecording(null);
    const seconds = Math.min(MAX_MASHUP_SECONDS, until - t.from);
    if (seconds < MIN_SECONDS) { setRecording(null); return setNote('That was too short. Try again.'); }
    setRecording('mixing');
    try {
      const out = await mix(t.blocks.map((b) => b.tap), t.from, seconds);
      const channels = [out.getChannelData(0), out.getChannelData(1)];
      setMashup({ file: new File([wav(channels, out.sampleRate)], 'mashup.wav', { type: 'audio/wav' }), seconds: out.duration, levels: barsOf(channels[0], BARS) });
    } catch { setNote('Could not make the mashup. Try again.'); }
    setRecording(null);
  }
  const finish = useRef(end);
  useEffect(() => { finish.current = end; });
  useEffect(() => {
    if (from === null || recording !== 'on') return;
    const timer = setInterval(() => { if (now() - from >= MAX_MASHUP_SECONDS) finish.current(); }, 50);
    return () => clearInterval(timer);
  }, [from, recording, now]);
  const swap = (a: number, b: number) => setPads((all) => { const next = [...all]; [next[a], next[b]] = [all[b], all[a]]; return next; });
  function hold(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!e.isPrimary || e.button !== 0) return;
    press.current = { i, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    const x = e.clientX - p.x, y = e.clientY - p.y;
    if (!p.moved && Math.hypot(x, y) < DRAG) return;
    p.moved = true;
    const to = [...grid.current!.children].findIndex((el, k) => {
      const r = el.getBoundingClientRect();
      return k !== p.i && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    setDrag({ from: p.i, to: to < 0 ? null : to, x, y });
  }
  function drop(e: PointerEvent) {
    if (!e.isPrimary || !press.current) return;
    if (drag && drag.to !== null) swap(drag.from, drag.to);
    // `press` stays, so the click that follows knows it was not a tap.
    setDrag(null);
  }
  function choose(s: PadSound) {
    setPads((all) => all.map((p, i) => (i === slot && p.sound.id !== s.id ? { sound: s, effect: 'normal' } : p)));
    dialog.current?.close();
  }
  const everywhere = brush !== 'normal' && pads.every((p) => p.effect === brush);
  function paintAll() {
    stopAll();
    setPads((all) => all.map((p) => ({ ...p, effect: everywhere ? 'normal' : brush })));
    setEffectsOn(true);
  }
  const onOff = <button className="switch" role="switch" aria-checked={effectsOn && anyEffect} aria-label="Effects on" disabled={!anyEffect} onClick={() => setEffectsOn(!effectsOn)}><i /></button>;
  const shown = sounds.filter((s) => matches(`${s.title} ${s.author ?? ''} ${s.set ?? ''}`, query.trim()));
  return (
    <>
      {recording === 'on' && <Recording blocks={take.current?.blocks ?? []} from={from} now={now} most={MAX_MASHUP_SECONDS} onStop={end} />}
      {recording === 'mixing' && <div className="player mashup"><span className="ready" role="status">Mixing</span></div>}
      {mashup && <Result file={mashup.file} seconds={mashup.seconds} levels={mashup.levels} onPlay={stopAll} />}
      {mashup && <div className="pad-bar">
        {canAdd && <button className="btn primary" onClick={() => { giveFile(mashup.file); router.push('/upload'); }}>Use this</button>}
        <button className="btn" onClick={record}>Try again</button>
        <button className="btn" onClick={() => { stopAll(); setMashup(null); }}>Discard</button>
      </div>}
      <div className="pad-top">
        {sets.length > 1 && !recording && !mashup && !editing && !painting && <div className="segments sets" role="group" aria-label="Pad set">
          {sets.map((s) => <button key={s.id} aria-pressed={set === s.id} onClick={() => { stopAll(); setNote(''); setSet(s.id); }}>{s.name}</button>)}
        </div>}
        {!recording && !mashup && <div className="pad-bar">
          <button className="btn" disabled={editing} onClick={record}><RecordIcon />Record</button>
          <button className="btn" disabled={!playing.length} onClick={stopAll}>Stop</button>
          <button className="btn" aria-pressed={editing} aria-label={editing ? 'Done changing pads' : 'Change pads'} onClick={() => { stopAll(); setNote(''); press.current = null; setDrag(null); setPainting(false); setEditing(!editing); }}>{editing ? 'Done' : 'Change'}</button>
          <button className="btn" aria-pressed={painting} aria-label={painting ? 'Done with effects' : 'Effects'} disabled={editing} onClick={() => { setNote(''); setPainting(!painting); }}>{painting ? 'Done' : 'Effects'}</button>
        </div>}
        {!painting && !editing && !mashup && recording !== 'mixing' && anyEffect && <div className="paint-row alone"><span className="hint">Effects</span>{onOff}</div>}
      </div>
      {painting && <div className="paint">
        <div className="segments effects" role="group" aria-label="Effect">
          {EFFECTS.map((f) => <button key={f} aria-pressed={brush === f} onClick={() => setBrush(f)}>{named(f)}</button>)}
        </div>
        <div className="paint-row">
          <span className="hint">{brush === 'normal' ? 'Tap pads to clear them' : `Tap pads to add ${named(brush)}`}</span>
          <button className="chip" aria-pressed={everywhere} disabled={brush === 'normal' && !anyEffect} onClick={paintAll}>{brush === 'normal' ? 'Clear all' : 'All pads'}</button>
          {onOff}
        </div>
      </div>}
      {note && <p role="status" className="note">{note}</p>}
      <div ref={grid} className={`pads${editing ? ' editing' : ''}${effectsOn ? '' : ' plain'}`} style={{ '--rows': Math.ceil(pads.length / 3), '--wide-rows': Math.ceil(pads.length / 6) } as CSSProperties} role="group" aria-label={editing ? 'Choose a pad to change' : 'Pads'}>
        {pads.map(({ sound: s, effect }, i) => {
          const sound = loaded[s.id], mine = playing.filter((p) => p.pad === i);
          return (
            <button key={i} className={`pad ${color(i)}`} style={drag?.from === i ? { translate: `${drag.x}px ${drag.y}px` } : undefined} data-drag={drag?.from === i || undefined} data-target={drag?.to === i || undefined} data-on={mine.length > 0 || undefined} aria-busy={!sound} data-failed={sound === 'failed' || undefined}
              aria-label={`${editing ? 'Change ' : ''}${s.title}${effect === 'normal' ? '' : `, ${effect}`}`}
              onContextMenu={(e) => e.preventDefault()}
              // On touching, not on lifting the finger: anything later feels slow.
              onPointerDown={(e) => { if (editing) hold(e, i); else if (e.button === 0) tap(i); }}
              onPointerMove={editing ? move : undefined}
              onPointerCancel={() => { press.current = null; setDrag(null); }}
              onPointerUp={(e) => { if (editing) drop(e); else player.current?.wake(); }}
              // Keyboards and screen readers send a click without a pointer.
              onClick={(e) => { const dragged = press.current?.moved; press.current = null; if (dragged && e.detail !== 0) return; if (editing || e.detail === 0) tap(i); else player.current?.wake(); }}>
              <span>{s.title}</span>
              {effect !== 'normal' && <small>{named(effect)}</small>}
              {mine.map(({ n, seconds }) => <i key={n} style={{ animationDuration: `${seconds}s` }} />)}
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
          <ul>{shown.map((s) => <li key={s.id}><button aria-pressed={slot !== null && pads[slot]?.sound.id === s.id} onClick={() => choose(s)}>{s.title}{s.set && <small>{s.set}</small>}</button></li>)}</ul>
          {!shown.length && <p className="hint">No sounds match.</p>}
        </div>
      </dialog>
    </>
  );
}
