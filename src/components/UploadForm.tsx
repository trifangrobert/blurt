'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { Crop } from '@/lib/crop';
import { MAX_BYTES, MAX_SECONDS } from '@/lib/limits';
import { CropEditor } from './CropEditor';
import { durationOf, uploadSound, type Progress } from './upload';

export function UploadForm({ author }: { author: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(''), [added, setAdded] = useState<{ title: string; slug: string } | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null), [problem, setProblem] = useState('');
  const picked = useRef<File | null>(null);
  const [preview, setPreview] = useState<{ file: File; seconds: number } | null>(null);
  const crop = useRef<Crop | null>(null), onCrop = useCallback((c: Crop | null) => { crop.current = c; }, []);
  const [title, setTitle] = useState('');
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null), cancelled = useRef(false);
  const [uploading, setUploading] = useState(false), [cancelling, setCancelling] = useState(false);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (preview && crop.current) { data.set('start', String(crop.current.start)); data.set('end', String(crop.current.end)); }
    cancelled.current = false;
    setBusy(true); setUploading(true); setMessage(''); setAdded(null); setProgress({ label: 'Uploading', percent: 0 });
    try {
      const sound = await uploadSound(data, setProgress);
      await fetch('/api/admin/refresh', { method: 'POST' }).catch(() => {});
      if (cancelled.current) {
        const undo = await fetch(`/api/admin/sounds/${sound.id}`, { method: 'DELETE' }).catch(() => null);
        setMessage(undo?.ok ? 'Cancelled, nothing was added.' : `Could not cancel: delete "${sound.title}" in your profile.`);
      } else { clear(); setAdded(sound); }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally { setBusy(false); setUploading(false); setCancelling(false); setProgress(null); router.refresh(); }
  }
  // Check the file as soon as it is picked, instead of after uploading it.
  async function check(file: File | null) {
    picked.current = file; crop.current = null; setPreview(null); setProblem(''); setMessage(''); setAdded(null);
    if (!file) return;
    if (file.size > MAX_BYTES) return setProblem('Files can be at most 4 MB.');
    const seconds = await durationOf(file);
    if (picked.current !== file || seconds === null) return;
    setPreview({ file, seconds });
  }
  function clear() { form.current?.reset(); setDirty(false); picked.current = null; crop.current = null; setPreview(null); setTitle(''); setProblem(''); }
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
        <label>MP3, M4A, WAV, OGG, MP4 or MOV, up to 4 MB. You keep up to {MAX_SECONDS} seconds of it.<input name="file" type="file" accept=".mp3,.m4a,.wav,.ogg,.opus,.mp4,.mov,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,video/mp4,video/quicktime" required aria-invalid={Boolean(problem)} onChange={(e) => check(e.target.files?.[0] ?? null)} /></label>
        {preview && <fieldset disabled={busy}><CropEditor key={`${preview.file.name}-${preview.file.lastModified}-${preview.file.size}`} file={preview.file} seconds={preview.seconds} title={title} author={author} onCrop={onCrop} /></fieldset>}
        <div className="actions">
          <button className="btn primary" disabled={busy || Boolean(problem)}>Add sound</button>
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
