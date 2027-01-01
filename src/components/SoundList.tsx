'use client';
import Link from 'next/link';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { Managed } from '@/lib/catalog';
import type { Crop } from '@/lib/crop';
import { matches } from '@/lib/slug';
import type { Tag } from '@/lib/types';
import { MAX_TITLE } from '@/lib/title';
import { CropEditor } from './CropEditor';
import { BinIcon, PauseIcon, PencilIcon, PlayIcon, ScissorsIcon, SearchIcon } from './icons';
import { TagPicker } from './TagPicker';
import { durationOf } from './upload';
import { useManage } from './useManage';

// A search box over a handful of sounds is only clutter.
const SEARCH_FROM = 6;

/** Sounds that can be played, opened, renamed, tagged, trimmed and deleted. `by` is only there for the admin. */
export function SoundList({ sounds, tags, empty, searchLabel }: { sounds: Managed[]; /** All there are to choose from. */ tags: Tag[]; empty: string; searchLabel: string }) {
  const { busy, message, remove, rename, tag, trim } = useManage();
  const [editing, setEditing] = useState<{ id: string; title: string; tags: string[] } | null>(null);
  // The sound being trimmed, once it is loaded.
  const [trimming, setTrimming] = useState<{ file: File; seconds: number } | 'loading' | null>(null), [cut, setCut] = useState(false), wanted = useRef<string | null>(null);
  const crop = useRef<Crop | null>(null), onCrop = useCallback((c: Crop | null) => { crop.current = c; setCut(c !== null); }, []);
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
  function edit(s: Managed | null) { wanted.current = null; crop.current = null; setCut(false); setTrimming(null); setEditing(s && { id: s.id, title: s.title, tags: s.tags.map((t) => t.id) }); }
  async function startTrim(s: Managed) {
    audio.current?.pause(); setPlaying(null); setProblem(''); setTrimming('loading'); wanted.current = s.id;
    const res = await fetch(s.m4aUrl).catch(() => null), file = res?.ok ? new File([await res.blob()], 'sound.m4a', { type: 'audio/mp4' }) : null, seconds = file && await durationOf(file);
    // Closed meanwhile.
    if (wanted.current !== s.id) return;
    if (file && seconds) return setTrimming({ file, seconds });
    setTrimming(null); setProblem('Could not load this sound.');
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    const old = sounds.find((s) => s.id === editing?.id);
    if (!editing || !old) return;
    // Tags first: they are quick, and a new title remakes the card and video.
    if (editing.tags.join() !== old.tags.map((t) => t.id).join() && !(await tag(editing.id, editing.tags))) return;
    if (crop.current) {
      if (!(await trim(editing.id, crop.current))) return;
      // Done, also if the title below fails.
      crop.current = null; setCut(false); setTrimming(null);
    }
    if (editing.title.trim() !== old.title && !(await rename(editing.id, editing.title))) return;
    edit(null);
  }
  return (
    <section className="managed">
      {searchable && <label className="search"><SearchIcon /><input type="search" placeholder={searchLabel} aria-label={searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} /></label>}
      <audio ref={audio} preload="none" onEnded={() => setPlaying(null)} />
      <ul className="list">{shown.map((s) => (editing?.id === s.id ? (
        <li key={s.id} className="card">
          <form className="rename" onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) edit(null); }}>
            <input aria-label={`New title for ${s.title}`} autoFocus required maxLength={MAX_TITLE} disabled={busy} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            <TagPicker tags={tags} value={editing.tags} disabled={busy} onChange={(ids) => setEditing({ ...editing, tags: ids })} />
            {trimming && trimming !== 'loading'
              ? <fieldset disabled={busy}><CropEditor file={trimming.file} seconds={trimming.seconds} title={editing.title} author={s.author ?? null} onCrop={onCrop} /></fieldset>
              : <button type="button" className="btn trim" disabled={busy || trimming === 'loading'} onClick={() => startTrim(s)}><ScissorsIcon />{trimming ? 'Loading the sound' : 'Trim the sound'}</button>}
            <button className="btn primary" disabled={busy || !editing.title.trim()}>{busy ? 'Saving' : 'Save'}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => edit(null)}>Cancel</button>
            <p className="hint">{busy ? 'Saving. This can take a few seconds.' : cut ? 'What you cut is gone for good. Links already sent play the trimmed sound.' : 'Links already sent keep working.'}</p>
          </form>
        </li>
      ) : (
        <li key={s.id} className="card row">
          <button className="play small" aria-label={`${playing === s.id ? 'Stop' : 'Play'} ${s.title}`} onClick={() => toggle(s)}>{playing === s.id ? <PauseIcon /> : <PlayIcon />}</button>
          <span><Link href={`/s/${s.slug}`} prefetch={false}>{s.title}</Link>{s.tags.length > 0 && <span className="tagged">{s.tags.map((t) => <img key={t.id} className="sticker" src={t.imageUrl} alt={t.name} title={t.name} />)}</span>}{s.by && <small>{s.by}{s.author && s.author !== s.by && `, shown as ${s.author}`}</small>}</span>
          <button className="btn icon" disabled={busy} aria-label={`Edit ${s.title}`} onClick={() => edit(s)}><PencilIcon /></button>
          <button className="btn icon" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => del(s)}><BinIcon /></button>
        </li>
      )))}</ul>
      {!shown.length && <p className="hint">{sounds.length ? 'No sounds match.' : empty}</p>}
      <p role="status" className="note">{problem || message}</p>
    </section>
  );
}
