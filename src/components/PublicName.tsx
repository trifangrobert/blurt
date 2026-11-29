'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MAX_NAME } from '@/lib/names';

export function PublicName({ current }: { current: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(current ?? ''), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage('');
    const res = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }).catch(() => null);
    if (res?.ok) { setMessage(name.trim() ? 'Saved.' : 'Your name is hidden.'); router.refresh(); }
    else setMessage(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.');
    setBusy(false);
  }
  return (
    <form className="panel" onSubmit={save}>
      <label>Your public name<input value={name} maxLength={MAX_NAME} placeholder="Not shown" autoComplete="nickname" onChange={(e) => setName(e.target.value)} /></label>
      <p className="hint">Optional. Everyone sees this on the sounds you added. Leave it empty to stay hidden.</p>
      <button className="btn" disabled={busy || name.trim() === (current ?? '')}>Save name</button>
      <p role="status">{message}</p>
    </form>
  );
}
