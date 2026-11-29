'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Managed } from '@/lib/catalog';

export function SoundList({ title, sounds, showBy = false, empty }: { title: string; sounds: Managed[]; showBy?: boolean; empty: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function remove(s: Managed) {
    if (!confirm(`Delete "${s.title}"? Shared links to it will stop working.`)) return;
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/sounds/${s.id}`, { method: 'DELETE' }).catch(() => null);
    setMessage(res?.ok ? 'Deleted.' : ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.');
    setBusy(false); router.refresh();
  }
  return (
    <section>
      <h2 className="section">{title}</h2>
      {!sounds.length && <p className="hint">{empty}</p>}
      <ul className="list">{sounds.map((s) => (
        <li key={s.id} className="card row"><span>{s.title}{showBy && <small>{s.by}</small>}</span><button className="btn" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => remove(s)}>Delete</button></li>
      ))}</ul>
      <p role="status" className="note">{message}</p>
    </section>
  );
}
