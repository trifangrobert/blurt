'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { UploadRequest } from '@/lib/roles';

export function Access({ id, request }: { id: string; request: UploadRequest }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function ask() {
    setBusy(true); setMessage('');
    const res = await fetch('/api/access', { method: 'POST' }).catch(() => null);
    if (!res?.ok) setMessage(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.');
    setBusy(false); router.refresh();
  }
  return (
      <div className="panel">
        {!request && <><p className="lead">One step left: request access</p><p>The admin will see your name, picture and email, and needs to approve you before you can upload.</p><button className="btn primary" disabled={busy} onClick={ask}>Request access</button></>}
        {request === 'pending' && <><p className="lead">Request sent</p><p>The admin needs to approve it. Blurt won’t email you, so check back here.</p></>}
        {request === 'declined' && <p>You cannot add sounds with this account.</p>}
        <p role="status">{message}</p>
        <p className="hint">Your account ID: {id}</p>
      </div>
  );
}
