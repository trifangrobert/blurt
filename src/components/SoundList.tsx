'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { Managed } from '@/lib/catalog';
import { matches } from '@/lib/slug';
import { BinIcon, GearIcon, PauseIcon, PlayIcon, SearchIcon } from './icons';
import { useManage } from './useManage';

// A search box over a handful of sounds is only clutter.
const SEARCH_FROM = 6;

/** Sounds that can be played, opened, edited and deleted. `by` is only there for the admin. */
export function SoundList({ sounds, empty, searchLabel }: { sounds: Managed[]; empty: string; searchLabel: string }) {
  const { busy, message, remove } = useManage();
  const [query, setQuery] = useState(''), [playing, setPlaying] = useState<string | null>(null), [problem, setProblem] = useState('');
  // One player for the whole list, so only one sound plays at a time.
  const audio = useRef<HTMLAudioElement>(null);
  const searchable = sounds.length >= SEARCH_FROM || query !== '';
  const shown = sounds.filter((s) => matches(`${s.title} ${s.by ?? ''} ${s.author ?? ''} ${s.tags.map((t) => t.name).join(' ')}`, query.trim()));
  function toggle(s: Managed) {
    const el = audio.current!;
    setProblem('');
    if (playing === s.id) { el.pause(); setPlaying(null); return; }
    el.src = s.m4aUrl; setPlaying(s.id);
    el.play().catch((e) => { if (e?.name !== 'AbortError') { setPlaying(null); setProblem('Could not play this sound.'); } });
  }
  function del(s: Managed) { if (playing === s.id) { audio.current?.pause(); setPlaying(null); } remove(s, s.by); }
  return (
    <section className="managed">
      {searchable && <label className="search"><SearchIcon /><input type="search" placeholder={searchLabel} aria-label={searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      <audio ref={audio} preload="none" onEnded={() => setPlaying(null)} />
      <ul className="list">{shown.map((s) => (
        <li key={s.id} className="card row">
          <button className="play small" aria-label={`${playing === s.id ? 'Stop' : 'Play'} ${s.title}`} onClick={() => toggle(s)}>{playing === s.id ? <PauseIcon /> : <PlayIcon />}</button>
          <span><Link href={`/s/${s.slug}`} prefetch={false}>{s.title}</Link>{s.tags.length > 0 && <span className="tagged">{s.tags.map((t) => <img key={t.id} className="sticker" src={t.imageUrl} alt={t.name} title={t.name} />)}</span>}{s.by && <small>{s.by}{s.author && s.author !== s.by && `, shown as ${s.author}`}</small>}</span>
          <Link href={`/s/${s.slug}/edit`} className="btn icon" aria-label={`Edit ${s.title}`}><GearIcon /></Link>
          <button className="btn icon" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => del(s)}><BinIcon /></button>
        </li>
      ))}</ul>
      {!shown.length && <p className="hint">{sounds.length ? 'No sounds match.' : empty}</p>}
      <p role="status" className="note">{problem || message}</p>
    </section>
  );
}
