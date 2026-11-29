'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Role } from '@/lib/roles';

export function Access({ id, name, role }: { id: string; name: string; role: Role }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function ask() {
    setBusy(true); setMessage('');
    const res = await fetch('/api/access', { method: 'POST' }).catch(() => null);
    if (!res?.ok) setMessage(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.');
    setBusy(false); router.refresh();
  }
  return (
    <>
      <div className="panel">
        {role === 'none' && <><p>You can ask to add sounds to Blurt. The admin will see your name, picture and email or GitHub username.</p><button className="btn primary" disabled={busy} onClick={ask}>Request access</button></>}
        {role === 'pending' && <p>Your request is waiting for approval. Come back later.</p>}
        {role === 'declined' && <p>You cannot add sounds with this account.</p>}
        <p role="status">{message}</p>
        <p className="hint">Your account ID: {id}</p>
      </div>
      <form method="post" action="/api/auth/logout"><button className="btn">Sign out {name}</button></form>
    </>
  );
}
