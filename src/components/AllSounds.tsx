'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { AdminSound } from '@/lib/catalog';
import { matches } from '@/lib/slug';
import { PauseIcon, PlayIcon, SearchIcon } from './icons';
import { useDelete } from './useDelete';

export function AllSounds({ sounds }: { sounds: AdminSound[] }) {
  const { busy, message, remove } = useDelete();
  const [query, setQuery] = useState(''), [playing, setPlaying] = useState<string | null>(null), [problem, setProblem] = useState('');
  // One player for the whole list, so only one sound plays at a time.
  const audio = useRef<HTMLAudioElement>(null);
  const shown = sounds.filter((s) => matches(`${s.title} ${s.by} ${s.author ?? ''}`, query.trim()));
  function toggle(s: AdminSound) {
    const el = audio.current!;
    setProblem('');
    if (playing === s.id) { el.pause(); setPlaying(null); return; }
    el.src = s.m4aUrl; setPlaying(s.id);
    el.play().catch((e) => { if (e?.name !== 'AbortError') { setPlaying(null); setProblem('Could not play this sound.'); } });
  }
  function del(s: AdminSound) { if (playing === s.id) { audio.current?.pause(); setPlaying(null); } remove(s, s.by); }
  return (
    <section>
      <label className="search"><SearchIcon /><input type="search" placeholder="Search title or person" aria-label="Search all sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <audio ref={audio} preload="none" onEnded={() => setPlaying(null)} />
      <p role="status" className="note">{problem || message}</p>
      <ul className="list">{shown.map((s) => (
        <li key={s.id} className="card row">
          <button className="play small" aria-label={`${playing === s.id ? 'Stop' : 'Play'} ${s.title}`} onClick={() => toggle(s)}>{playing === s.id ? <PauseIcon /> : <PlayIcon />}</button>
          <span><Link href={`/s/${s.slug}`} prefetch={false}>{s.title}</Link><small>{s.by}{s.author && s.author !== s.by && `, shown as ${s.author}`}</small></span>
          <button className="btn" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => del(s)}>Delete</button>
        </li>
      ))}</ul>
      {!shown.length && <p className="empty">{sounds.length ? 'No sounds match.' : 'No sounds yet.'}</p>}
    </section>
  );
}
