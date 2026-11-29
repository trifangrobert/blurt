'use client';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import type { Managed } from '@/lib/catalog';
import { matches } from '@/lib/slug';
import { MAX_TITLE } from '@/lib/title';
import { BinIcon, PauseIcon, PencilIcon, PlayIcon, SearchIcon } from './icons';
import { useManage } from './useManage';

// A search box over a handful of sounds is only clutter.
const SEARCH_FROM = 6;

/** Sounds that can be played, opened, renamed and deleted. `by` is only there for the admin. */
export function SoundList({ sounds, empty, searchLabel }: { sounds: Managed[]; empty: string; searchLabel: string }) {
  const { busy, message, remove, rename } = useManage();
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [query, setQuery] = useState(''), [playing, setPlaying] = useState<string | null>(null), [problem, setProblem] = useState('');
  // One player for the whole list, so only one sound plays at a time.
  const audio = useRef<HTMLAudioElement>(null);
  const searchable = sounds.length >= SEARCH_FROM || query !== '';
  const shown = sounds.filter((s) => matches(`${s.title} ${s.by ?? ''} ${s.author ?? ''}`, query.trim()));
  function toggle(s: Managed) {
    const el = audio.current!;
    setProblem('');
    if (playing === s.id) { el.pause(); setPlaying(null); return; }
    el.src = s.m4aUrl; setPlaying(s.id);
    el.play().catch((e) => { if (e?.name !== 'AbortError') { setPlaying(null); setProblem('Could not play this sound.'); } });
  }
  function del(s: Managed) { if (playing === s.id) { audio.current?.pause(); setPlaying(null); } remove(s, s.by); }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (editing && await rename(editing.id, editing.title)) setEditing(null);
  }
  return (
    <section className="managed">
      {searchable && <label className="search"><SearchIcon /><input type="search" placeholder={searchLabel} aria-label={searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      <audio ref={audio} preload="none" onEnded={() => setPlaying(null)} />
      <ul className="list">{shown.map((s) => (editing?.id === s.id ? (
        <li key={s.id} className="card">
          <form className="rename" onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setEditing(null); }}>
            <input aria-label={`New title for ${s.title}`} autoFocus required maxLength={MAX_TITLE} disabled={busy} value={editing.title} onChange={(e) => setEditing({ id: s.id, title: e.target.value })} />
            <button className="btn primary" disabled={busy || !editing.title.trim()}>{busy ? 'Saving' : 'Save'}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
            <p className="hint">{busy ? 'Remaking the card and video, this takes a few seconds.' : 'Links already sent keep working.'}</p>
          </form>
        </li>
      ) : (
        <li key={s.id} className="card row">
          <button className="play small" aria-label={`${playing === s.id ? 'Stop' : 'Play'} ${s.title}`} onClick={() => toggle(s)}>{playing === s.id ? <PauseIcon /> : <PlayIcon />}</button>
          <span><Link href={`/s/${s.slug}`} prefetch={false}>{s.title}</Link>{s.by && <small>{s.by}{s.author && s.author !== s.by && `, shown as ${s.author}`}</small>}</span>
          <button className="btn icon" disabled={busy} aria-label={`Rename ${s.title}`} onClick={() => setEditing({ id: s.id, title: s.title })}><PencilIcon /></button>
          <button className="btn icon" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => del(s)}><BinIcon /></button>
        </li>
      )))}</ul>
      {!shown.length && <p className="hint">{sounds.length ? 'No sounds match.' : empty}</p>}
      <p role="status" className="note">{problem || message}</p>
    </section>
  );
}
