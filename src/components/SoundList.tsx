'use client';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import type { Managed } from '@/lib/catalog';
import { matches } from '@/lib/slug';
import type { Tag } from '@/lib/types';
import { MAX_TITLE } from '@/lib/title';
import { BinIcon, PauseIcon, PencilIcon, PlayIcon, SearchIcon } from './icons';
import { TagPicker } from './TagPicker';
import { useManage } from './useManage';

// A search box over a handful of sounds is only clutter.
const SEARCH_FROM = 6;

/** Sounds that can be played, opened, renamed, tagged and deleted. `by` is only there for the admin. */
export function SoundList({ sounds, tags, empty, searchLabel }: { sounds: Managed[]; /** All there are to choose from. */ tags: Tag[]; empty: string; searchLabel: string }) {
  const { busy, message, remove, rename, tag } = useManage();
  const [editing, setEditing] = useState<{ id: string; title: string; tags: string[] } | null>(null);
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
  async function save(e: FormEvent) {
    e.preventDefault();
    const old = sounds.find((s) => s.id === editing?.id);
    if (!editing || !old) return;
    // Tags first: they are quick, and a new title remakes the card and video.
    if (editing.tags.join() !== old.tags.map((t) => t.id).join() && !(await tag(editing.id, editing.tags))) return;
    if (editing.title.trim() !== old.title && !(await rename(editing.id, editing.title))) return;
    setEditing(null);
  }
  return (
    <section className="managed">
      {searchable && <label className="search"><SearchIcon /><input type="search" placeholder={searchLabel} aria-label={searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      <audio ref={audio} preload="none" onEnded={() => setPlaying(null)} />
      <ul className="list">{shown.map((s) => (editing?.id === s.id ? (
        <li key={s.id} className="card">
          <form className="rename" onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setEditing(null); }}>
            <input aria-label={`New title for ${s.title}`} autoFocus required maxLength={MAX_TITLE} disabled={busy} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            <TagPicker tags={tags} value={editing.tags} disabled={busy} onChange={(ids) => setEditing({ ...editing, tags: ids })} />
            <button className="btn primary" disabled={busy || !editing.title.trim()}>{busy ? 'Saving' : 'Save'}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
            <p className="hint">{busy ? 'Saving. A new title takes a few seconds.' : 'Links already sent keep working.'}</p>
          </form>
        </li>
      ) : (
        <li key={s.id} className="card row">
          <button className="play small" aria-label={`${playing === s.id ? 'Stop' : 'Play'} ${s.title}`} onClick={() => toggle(s)}>{playing === s.id ? <PauseIcon /> : <PlayIcon />}</button>
          <span><Link href={`/s/${s.slug}`} prefetch={false}>{s.title}</Link>{s.tags.length > 0 && <span className="tagged">{s.tags.map((t) => <img key={t.id} className="sticker" src={t.imageUrl} alt={t.name} title={t.name} />)}</span>}{s.by && <small>{s.by}{s.author && s.author !== s.by && `, shown as ${s.author}`}</small>}</span>
          <button className="btn icon" disabled={busy} aria-label={`Edit ${s.title}`} onClick={() => setEditing({ id: s.id, title: s.title, tags: s.tags.map((t) => t.id) })}><PencilIcon /></button>
          <button className="btn icon" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => del(s)}><BinIcon /></button>
        </li>
      )))}</ul>
      {!shown.length && <p className="hint">{sounds.length ? 'No sounds match.' : empty}</p>}
      <p role="status" className="note">{problem || message}</p>
    </section>
  );
}
