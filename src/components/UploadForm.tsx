'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Crop } from '@/lib/crop';
import { MAX_BYTES, MAX_DECODED_SECONDS, MAX_PICKED_BYTES, MAX_SECONDS } from '@/lib/limits';
import type { Tag } from '@/lib/types';
import { CropEditor } from './CropEditor';
import { cutToWav } from './cut';
import { takeFile } from './handoff';
import { RecordButton } from './RecordButton';
import { TagPicker } from './TagPicker';
import { durationOf, uploadSound, type Progress } from './upload';
import { UploadIcon } from './icons';
import { isClip, LinkClip } from './LinkClip';

export function UploadForm({ author, tags, links }: { author: string | null; tags: Tag[]; links: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(''), [added, setAdded] = useState<{ title: string; slug: string } | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null), [problem, setProblem] = useState('');
  const picked = useRef<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; seconds: number } | null>(null);
  const crop = useRef<Crop | null>(null), onCrop = useCallback((c: Crop | null) => { crop.current = c; }, []);
  // A recording takes the place of the picked file. A new take throws away one that is still running.
  const [recorded, setRecorded] = useState<File | null>(null), [recording, setRecording] = useState(false), [take, setTake] = useState(0), [getting, setGetting] = useState(false);
  const input = useRef<HTMLInputElement>(null), [name, setName] = useState('');
  const [title, setTitle] = useState(''), [chosen, setChosen] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null), cancelled = useRef(false);
  const [uploading, setUploading] = useState(false), [cancelling, setCancelling] = useState(false);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const part = crop.current, big = preview && preview.file.size > MAX_BYTES ? preview : null;
    if (recorded) data.set('file', recorded);
    if (preview && part && !big) { data.set('start', String(part.start)); data.set('end', String(part.end)); }
    cancelled.current = false;
    setBusy(true); setUploading(true); setMessage(''); setAdded(null); setProgress({ label: big ? 'Cutting' : 'Uploading', percent: 0 });
    try {
      if (big) {
        const small = await cutToWav(big.file, part ?? { start: 0, end: big.seconds }).catch(() => { throw new Error('This browser could not cut the file. Try one under 4 MB.'); });
        data.set('file', small);
      }
      const sound = await uploadSound(data, setProgress);
      // Tagging also refreshes the list. The sound is there either way, so a failure only leaves it without tags.
      const tagged = !chosen.length || cancelled.current || (await fetch(`/api/admin/sounds/${sound.id}/tags`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tags: chosen }) }).catch(() => null))?.ok;
      await fetch('/api/admin/refresh', { method: 'POST' }).catch(() => {});
      if (cancelled.current) {
        const undo = await fetch(`/api/admin/sounds/${sound.id}`, { method: 'DELETE' }).catch(() => null);
        setMessage(undo?.ok ? 'Cancelled, nothing was added.' : `Could not cancel: delete "${sound.title}" in your profile.`);
      } else { clear(); if (tagged) setAdded(sound); else setMessage(`"${sound.title}" was added, but without its tags. Add them in your profile.`); }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally { setBusy(false); setUploading(false); setCancelling(false); setProgress(null); router.refresh(); }
  }
  // Check the file as soon as it is picked, instead of after uploading it.
  async function check(file: File | null) {
    picked.current = file; crop.current = null; setPreview(null); setProblem(''); setMessage(''); setAdded(null);
    if (!file) return;
    if (file.size > MAX_PICKED_BYTES) return setProblem('Files can be at most 50 MB.');
    const seconds = await durationOf(file);
    if (picked.current !== file) return;
    const big = file.size > MAX_BYTES;
    if (seconds === null) { if (big) setProblem('This browser cannot open the file, so it can be at most 4 MB.'); return; }
    if (big && seconds > MAX_DECODED_SECONDS) return setProblem('Files over 4 MB can be at most 15 minutes long.');
    setPreview({ file, seconds });
  }
  // A mashup from the pads.
  useEffect(() => { const f = takeFile(); if (f) { setRecorded(f); setDirty(true); check(f); } }, []);
  function startOver() { check(null); setRecorded(null); if (input.current) input.current.value = ''; setName(''); setDirty(true); }
  function clear() { form.current?.reset(); setName(''); setRecorded(null); setRecording(false); setGetting(false); setTake((n) => n + 1); setDirty(false); picked.current = null; crop.current = null; setPreview(null); setTitle(''); setChosen([]); setProblem(''); }
  // Cutting the connection would not reliably stop the server, or could stop it
  // before it cleans up. So let the upload finish, then remove it.
  function cancel() {
    if (!uploading) { clear(); setMessage(''); return; }
    cancelled.current = true;
    setCancelling(true);
  }
  return (
      <form className="panel" ref={form} onSubmit={upload} onChange={() => setDirty(true)}>
        <label>Title<input name="title" required maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="sources" role="group" aria-labelledby="source">
        <p id="source">Your sound, up to {MAX_SECONDS} seconds. You can trim it.</p>
        {/* The real file field lies over the whole box, so dropping a file and the browser's own messages work. */}
        <label className="pick"><UploadIcon /><b>{name || 'Upload a file'}</b><small>{name ? 'Tap to choose another' : 'MP3, M4A, WAV, OGG, MP4 or MOV, up to 50 MB'}</small><input ref={input} name="file" type="file" disabled={busy || recording || getting} accept=".mp3,.m4a,.wav,.ogg,.opus,.mp4,.mov,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,video/mp4,video/quicktime" required={!recorded} aria-invalid={Boolean(problem)} onChange={(e) => { setRecorded(null); setName(e.target.files?.[0]?.name ?? ''); check(e.target.files?.[0] ?? null); }} /></label>
        <RecordButton key={take} again={recorded?.name === 'recording.wav'} disabled={busy || getting} onStart={() => { startOver(); setRecording(true); }} onEnd={() => setRecording(false)} onFile={(f) => { setRecorded(f); check(f); }} onProblem={setMessage} />
        {links && <div className="or" aria-hidden="true">or</div>}
        {links && <LinkClip key={`link-${take}`} clipped={isClip(recorded)} disabled={busy || recording} onStart={() => { startOver(); setGetting(true); }} onEnd={() => setGetting(false)} onFile={(f) => { setRecorded(f); check(f); }} onAgain={startOver} />}
        </div>
        {preview && <fieldset disabled={busy}><CropEditor key={`${preview.file.name}-${preview.file.lastModified}-${preview.file.size}`} file={preview.file} seconds={preview.seconds} clipped={isClip(preview.file)} title={title} author={author} onCrop={onCrop} /></fieldset>}
        <TagPicker key={`tags-${take}`} tags={tags} value={chosen} disabled={busy} onChange={(ids) => { setChosen(ids); setDirty(true); }} />
        <div className="actions">
          <button className="btn primary" disabled={busy || recording || getting || Boolean(problem)}>Add sound</button>
          <button type="button" className="btn" disabled={cancelling || (!dirty && !uploading)} onClick={cancel}>Cancel</button>
        </div>
        {progress && <div className="progress">
          <div className="progress-label"><span>{cancelling ? 'Cancelling' : progress.label}</span><span>{Math.round(progress.percent)}%</span></div>
          <div className="track" role="progressbar" aria-label="Adding sound" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.percent)} aria-valuetext={cancelling ? 'Cancelling' : progress.label}>
            <div className="fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>}
        <p role="status">{problem || message || (added && <>Sound added. <Link href={`/s/${added.slug}`}>Open {added.title}</Link></>)}</p>
      </form>
  );
}
