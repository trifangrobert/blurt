'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import type { Sound } from '@/lib/types';

const MAX = 4 * 1024 * 1024;
async function errorFrom(res: Response) {
  return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `Failed (${res.status})`;
}

export function Admin({ name, sounds }: { name: string; sounds: Sound[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null), cancelled = useRef(false);
  const [uploading, setUploading] = useState(false), [cancelling, setCancelling] = useState(false);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget), file = data.get('file');
    if (file instanceof File && file.size > MAX) return setMessage('Files can be at most 4 MB.');
    cancelled.current = false;
    setBusy(true); setUploading(true); setMessage('Converting…');
    try {
      const res = await fetch('/api/admin/sounds', { method: 'POST', body: data });
      if (!res.ok) return setMessage(await errorFrom(res));
      const sound = (await res.json()) as Sound;
      if (cancelled.current) {
        const undo = await fetch(`/api/admin/sounds/${sound.id}`, { method: 'DELETE' });
        setMessage(undo.ok ? 'Cancelled, nothing was added.' : `Could not cancel: delete "${sound.title}" below.`);
      } else { clear(); setMessage('Added.'); }
      router.refresh();
    } catch {
      setMessage(cancelled.current ? 'Network error while cancelling. Check the list below.' : 'Network error, try again.');
      router.refresh();
    } finally { setBusy(false); setUploading(false); setCancelling(false); }
  }
  function clear() { form.current?.reset(); setDirty(false); }
  // Cutting the connection would not reliably stop the server, or could stop it
  // before it cleans up. So let the upload finish, then remove it.
  function cancel() {
    if (!uploading) { clear(); setMessage(''); return; }
    cancelled.current = true;
    setCancelling(true); setMessage('Cancelling…');
  }
  async function remove(s: Sound) {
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
        <label>MP3, M4A, WAV, OGG, MP4 or MOV, up to 30 seconds and 4 MB<input name="file" type="file" accept=".mp3,.m4a,.wav,.ogg,.opus,.mp4,.mov,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,video/mp4,video/quicktime" required /></label>
        <div className="actions">
          <button className="btn primary" disabled={busy}>Add sound</button>
          <button type="button" className="btn" disabled={cancelling || (!dirty && !uploading)} onClick={cancel}>Cancel</button>
        </div>
        <p role="status">{message}</p>
      </form>
      <ul className="list">{sounds.map((s) => (
        <li key={s.id} className="card row"><span>{s.title}</span><button className="btn" disabled={busy} onClick={() => remove(s)}>Delete</button></li>
      ))}</ul>
      <form method="post" action="/api/auth/logout"><button className="btn">Sign out {name}</button></form>
    </>
  );
}
