import { useEffect, useRef, useState } from 'react';
import type { Managed } from '@/lib/catalog';
import { MAX_TAGS } from '@/lib/limits';
import { matches } from '@/lib/slug';
import type { Tag } from '@/lib/types';
import { CloseIcon, SearchIcon } from './icons';

export type Changes = { add: string[]; remove: string[] };

/** Every sound in one list, to put one tag on many at once. */
export function TagSounds({ tag, sounds, busy, onSave, onClose }: { tag: Tag; sounds: Managed[]; busy: boolean; onSave: (c: Changes) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [query, setQuery] = useState('');
  const has = (s: Managed) => s.tags.some((t) => t.id === tag.id);
  // Only what was changed here, so nothing done elsewhere meanwhile is undone.
  const [changed, setChanged] = useState<string[]>([]);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const shown = sounds.filter((s) => matches(`${s.title} ${s.by ?? ''} ${s.author ?? ''}`, query.trim())), moved = sounds.filter((s) => changed.includes(s.id));
  return (
    <dialog ref={dialog} className="ask pick tag-sounds" tabIndex={-1} aria-label={`Sounds with ${tag.name}`} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <div>
        <div className="pick-head">
          <p><img className="sticker" src={tag.imageUrl} alt="" />{tag.name}</p>
          <button className="close" aria-label="Close" onClick={() => dialog.current?.close()}><CloseIcon /></button>
        </div>
        <label className="search"><SearchIcon /><input type="search" placeholder="Search sounds" aria-label="Search sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <ul>{shown.map((s) => {
          const on = has(s) !== changed.includes(s.id), others = s.tags.filter((t) => t.id !== tag.id), full = others.length >= MAX_TAGS;
          return (
            <li key={s.id}><label>
              <input type="checkbox" checked={on} disabled={busy || full} onChange={() => setChanged((c) => (c.includes(s.id) ? c.filter((id) => id !== s.id) : [...c, s.id]))} />
              <span>{s.title}{full && <small>Has {MAX_TAGS} tags already</small>}</span>
              {others.map((t) => <img key={t.id} className="sticker" src={t.imageUrl} alt={t.name} title={t.name} />)}
            </label></li>
          );
        })}</ul>
        {!shown.length && <p className="hint">{sounds.length ? 'No sounds match.' : 'No sounds yet.'}</p>}
        <button className="btn primary" disabled={busy || !changed.length} onClick={() => onSave({ add: moved.filter((s) => !has(s)).map((s) => s.id), remove: moved.filter(has).map((s) => s.id) })}>{busy ? 'Saving' : changed.length ? `Save ${changed.length} ${changed.length === 1 ? 'change' : 'changes'}` : 'Save'}</button>
      </div>
    </dialog>
  );
}
