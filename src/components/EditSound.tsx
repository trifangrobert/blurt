'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Crop } from '@/lib/crop';
import { MAX_TAGS } from '@/lib/limits';
import { MAX_TITLE } from '@/lib/title';
import type { Sound, Tag } from '@/lib/types';
import { CropEditor } from './CropEditor';
import { BinIcon, CheckIcon, ChevronIcon, ScissorsIcon } from './icons';
import { TagPicker } from './TagPicker';
import { durationOf } from './upload';
import { errorOf, useManage } from './useManage';

/** Everything that can be changed about one sound. */
export function EditSound({ sound, tags }: { sound: Sound; /** All there are to choose from. */ tags: Tag[] }) {
  const router = useRouter(), { busy: deleting, message: problem, remove } = useManage();
  const [title, setTitle] = useState(sound.title), [chosen, setChosen] = useState(() => sound.tags.map((t) => t.id));
  const [crop, setCrop] = useState<Crop | null>(null), onCrop = useCallback((c: Crop | null) => setCrop(c), []);
  const [loaded, setLoaded] = useState<{ url: string; file: File; seconds: number } | null>(null), [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false), [message, setMessage] = useState('');
  const url = sound.m4aUrl, busy = saving || deleting;

  // Again after trimming, which gives it a new address.
  useEffect(() => {
    let live = true;
    setFailed(false);
    (async () => {
      const res = await fetch(url).catch(() => null), file = res?.ok ? new File([await res.blob()], 'sound.m4a', { type: 'audio/mp4' }) : null, seconds = file && await durationOf(file);
      if (!live) return;
      if (file && seconds) setLoaded({ url, file, seconds }); else setFailed(true);
    })().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [url]);

  const retitled = title.trim() !== sound.title, retagged = chosen.join() !== sound.tags.map((t) => t.id).join();
  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setMessage('');
    const send = async (path: string, method: string, body: object) => {
      const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
      if (!res?.ok) throw new Error(await errorOf(res));
    };
    try {
      if (retagged) await send(`/api/admin/sounds/${sound.id}/tags`, 'PUT', { tags: chosen });
      // Done once it worked, also when the title after it fails.
      if (crop) { await send('/api/admin/trim', 'POST', { id: sound.id, ...crop }); setCrop(null); setLoaded(null); }
      if (retitled) await send('/api/admin/rename', 'POST', { id: sound.id, title });
      setMessage('Saved.');
    } catch (err) { setMessage((err as Error).message); }
    setSaving(false); router.refresh();
  }
  async function del() { if (await remove(sound)) router.push('/'); }
  // In the order they were chosen, as on the card.
  const picked = chosen.flatMap((id) => tags.find((t) => t.id === id) ?? []);
  const changed = crop !== null || retitled || retagged;
  return (
    <>
      <form className="edit" onSubmit={save}>
        <section className="panel">
          <label>Title<input required maxLength={MAX_TITLE} disabled={busy} value={title} onChange={(e) => { setTitle(e.target.value); setMessage(''); }} /></label>
          {loaded?.url === url
            ? <fieldset disabled={busy}><CropEditor key={url} plain file={loaded.file} seconds={loaded.seconds} title={title} author={null} onCrop={onCrop} /></fieldset>
            : <p className="loading">{failed ? 'Could not load this sound, so it cannot be trimmed now.' : 'Loading the sound…'}</p>}
          {crop && <p className="warning"><ScissorsIcon />What you cut is gone for good. Links already sent play the trimmed sound.</p>}
        </section>
        {tags.length > 0 && <details className="panel tags">
          <summary><span>Tags<small>up to {MAX_TAGS}</small></span>{picked.length ? <span className="picked">{picked.map((t) => <img key={t.id} src={t.imageUrl} alt={t.name} title={t.name} />)}</span> : <span className="none">None</span>}<ChevronIcon /></summary>
          <TagPicker tags={tags} value={chosen} disabled={busy} onChange={(ids) => { setChosen(ids); setMessage(''); }} />
        </details>}
        <button className="btn save" disabled={busy || !title.trim() || !changed}><CheckIcon />{saving ? 'Saving, this can take a few seconds' : 'Save changes'}</button>
        <p role="status">{message || problem}</p>
      </form>
      <button type="button" className="btn delete" disabled={busy} onClick={del}><BinIcon />Delete this sound</button>
    </>
  );
}
