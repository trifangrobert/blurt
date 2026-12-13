'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MAX_PICTURE_BYTES, MAX_TAG_NAME } from '@/lib/limits';
import type { Managed } from '@/lib/catalog';
import type { Tag } from '@/lib/types';
import { BinIcon, PencilIcon } from './icons';
import { makeSticker } from './sticker';
import { TagSounds } from './TagSounds';
import { errorOf } from './useManage';

type Counted = Tag & { sounds: number };
const many = (n: number) => `${n} ${n === 1 ? 'sound' : 'sounds'}`;

export function TagList({ tags, sounds }: { tags: Counted[]; sounds: Managed[] }) {
  const router = useRouter();
  const [at, setAt] = useState<{ n: number; of: number } | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null), [choosing, setChoosing] = useState<string | null>(null);
  const chosen = tags.find((t) => t.id === choosing);
  /** The file's name becomes the tag's name. */
  async function add(files: File[]) {
    const failed: string[] = [];
    setMessage('');
    for (const [i, file] of files.entries()) {
      setAt({ n: i + 1, of: files.length });
      try {
        if (file.size > MAX_PICTURE_BYTES) throw new Error('too large');
        const body = new FormData();
        body.set('name', file.name.replace(/\.[^.]*$/, '')); body.set('file', await makeSticker(file), 'sticker.png');
        if (!(await fetch('/api/admin/tags', { method: 'POST', body })).ok) throw new Error('refused');
      } catch { failed.push(file.name); }
    }
    setAt(null);
    setMessage([files.length > failed.length && `Added ${files.length - failed.length}.`, failed.length > 0 && `Not added: ${failed.join(', ')}. Names can be up to ${MAX_TAG_NAME} characters.`].filter(Boolean).join(' '));
    router.refresh();
  }
  async function send(id: string, init: RequestInit, done: string) {
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/tags/${id}`, init).catch(() => null);
    setMessage(res?.ok ? done : await errorOf(res));
    setBusy(false); router.refresh();
    return res?.ok ?? false;
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (editing && await send(editing.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: editing.name }) }, 'Renamed.')) setEditing(null);
  }
  function remove(t: Counted) {
    if (confirm(`Delete the tag "${t.name}"?${t.sounds ? ` It comes off ${many(t.sounds)}.` : ''}`)) send(t.id, { method: 'DELETE' }, 'Deleted.');
  }
  return (
    <section className="managed">
      <div className="picker">
        <label className="btn">{at ? `Adding ${at.n} of ${at.of}` : 'Add tags'}<input type="file" multiple accept="image/*,.svg" aria-label="Add tags" disabled={!!at} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) add(files); }} /></label>
        <p className="hint">Pick one or more pictures. The file name becomes the tag’s name, and an existing name gets the new picture.</p>
      </div>
      <p role="status" className="note">{message}</p>
      <ul className="list">{tags.map((t) => (editing?.id === t.id ? (
        <li key={t.id} className="card">
          <form className="rename" onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setEditing(null); }}>
            <input aria-label={`New name for ${t.name}`} autoFocus required maxLength={MAX_TAG_NAME} disabled={busy} value={editing.name} onChange={(e) => setEditing({ id: t.id, name: e.target.value })} />
            <button className="btn primary" disabled={busy || !editing.name.trim()}>Save</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
          </form>
        </li>
      ) : (
        <li key={t.id} className="card row">
          <img className="sticker" src={t.imageUrl} alt="" />
          <span>{t.name}<button className="choose" disabled={busy} aria-label={`Choose sounds for ${t.name}`} onClick={() => setChoosing(t.id)}>{t.sounds ? many(t.sounds) : 'Choose sounds'}</button></span>
          <button className="btn icon" disabled={busy} aria-label={`Rename ${t.name}`} onClick={() => setEditing({ id: t.id, name: t.name })}><PencilIcon /></button>
          <button className="btn icon" disabled={busy} aria-label={`Delete ${t.name}`} onClick={() => remove(t)}><BinIcon /></button>
        </li>
      )))}</ul>
      {chosen && <TagSounds tag={chosen} sounds={sounds} busy={busy} onClose={() => setChoosing(null)} onSave={async (changes) => {
        await send(`${chosen.id}/sounds`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) }, 'Saved.');
        setChoosing(null);
      }} />}
    </section>
  );
}
