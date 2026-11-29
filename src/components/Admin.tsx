'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { Sound } from '@/lib/types';

const MAX = 4 * 1024 * 1024;
async function errorFrom(res: Response) {
  return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `Failed (${res.status})`;
}

export function Admin({ name, sounds }: { name: string; sounds: Sound[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form), file = data.get('file');
    if (file instanceof File && file.size > MAX) return setMessage('Files can be at most 4 MB.');
    setBusy(true); setMessage('Converting…');
    try {
      const res = await fetch('/api/admin/sounds', { method: 'POST', body: data });
      if (!res.ok) return setMessage(await errorFrom(res));
      form.reset(); setMessage('Added.'); router.refresh();
    } catch { setMessage('Network error, try again.'); } finally { setBusy(false); }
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
      <form className="panel" onSubmit={upload}>
        <label>Title<input name="title" required maxLength={80} /></label>
        <label>MP3, M4A, WAV, OGG, MP4 or MOV, up to 30 seconds and 4 MB<input name="file" type="file" accept=".mp3,.m4a,.wav,.ogg,.opus,.mp4,.mov,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,video/mp4,video/quicktime" required /></label>
        <button className="btn primary" disabled={busy}>Add sound</button>
        <p role="status">{message}</p>
      </form>
      <ul className="list">{sounds.map((s) => (
        <li key={s.id} className="card row"><span>{s.title}</span><button className="btn" disabled={busy} onClick={() => remove(s)}>Delete</button></li>
      ))}</ul>
      <form method="post" action="/api/auth/logout"><button className="btn">Sign out {name}</button></form>
    </>
  );
}
