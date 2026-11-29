'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { MAX_BYTES, MAX_SECONDS, TOO_LONG } from '@/lib/limits';
import type { Managed } from '@/lib/catalog';
import { durationOf, uploadSound, type Progress } from './upload';

async function errorFrom(res: Response) {
  return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `Failed (${res.status})`;
}

export function Admin({ name, sounds, showBy }: { name: string; sounds: Managed[]; showBy: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [progress, setProgress] = useState<Progress | null>(null), [problem, setProblem] = useState('');
  const picked = useRef<File | null>(null);
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null), cancelled = useRef(false);
  const [uploading, setUploading] = useState(false), [cancelling, setCancelling] = useState(false);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    cancelled.current = false;
    setBusy(true); setUploading(true); setMessage(''); setProgress({ label: 'Uploading', percent: 0 });
    try {
      const sound = await uploadSound(data, setProgress);
      await fetch('/api/admin/refresh', { method: 'POST' }).catch(() => {});
      if (cancelled.current) {
        const undo = await fetch(`/api/admin/sounds/${sound.id}`, { method: 'DELETE' }).catch(() => null);
        setMessage(undo?.ok ? 'Cancelled, nothing was added.' : `Could not cancel: delete "${sound.title}" below.`);
      } else { clear(); setMessage('Added.'); }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally { setBusy(false); setUploading(false); setCancelling(false); setProgress(null); router.refresh(); }
  }
  // Check the file as soon as it is picked, instead of after uploading it.
  async function check(file: File | null) {
    picked.current = file; setProblem(''); setMessage('');
    if (!file) return;
    if (file.size > MAX_BYTES) return setProblem('Files can be at most 4 MB.');
    const seconds = await durationOf(file);
    if (picked.current === file && seconds !== null && seconds > MAX_SECONDS + 0.5) setProblem(TOO_LONG);
  }
  function clear() { form.current?.reset(); setDirty(false); picked.current = null; setProblem(''); }
  // Cutting the connection would not reliably stop the server, or could stop it
  // before it cleans up. So let the upload finish, then remove it.
  function cancel() {
    if (!uploading) { clear(); setMessage(''); return; }
    cancelled.current = true;
    setCancelling(true);
  }
  async function remove(s: Managed) {
    if (!confirm(`Delete "${s.title}"? Shared links to it will stop working.`)) return;
    setBusy(true); setMessage('');
    try {
      const res = await fetch(`/api/admin/sounds/${s.id}`, { method: 'DELETE' });
      setMessage(res.ok ? 'Deleted.' : await errorFrom(res)); router.refresh();
    } catch { setMessage('Network error, try again.'); } finally { setBusy(false); }
  }
  return (
    <>
      <form className="panel" ref={form} onSubmit={upload} onChange={() => setDirty(true)}>
        <label>Title<input name="title" required maxLength={80} /></label>
        <label>MP3, M4A, WAV, OGG, MP4 or MOV, up to {MAX_SECONDS} seconds and 4 MB<input name="file" type="file" accept=".mp3,.m4a,.wav,.ogg,.opus,.mp4,.mov,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,video/mp4,video/quicktime" required aria-invalid={Boolean(problem)} onChange={(e) => check(e.target.files?.[0] ?? null)} /></label>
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
        <p role="status">{problem || message}</p>
      </form>
      <ul className="list">{sounds.map((s) => (
        <li key={s.id} className="card row"><span>{s.title}{showBy && <small>{s.by}</small>}</span><button className="btn" disabled={busy} onClick={() => remove(s)}>Delete</button></li>
      ))}</ul>
      <form method="post" action="/api/auth/logout"><button className="btn">Sign out {name}</button></form>
    </>
  );
}
