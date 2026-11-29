'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function DeleteLikes({ count }: { count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function remove() {
    if (!confirm(`Delete all your likes (${count})? This cannot be undone.`)) return;
    setBusy(true);
    const res = await fetch('/api/likes', { method: 'DELETE' }).catch(() => null);
    setMessage(res?.ok ? 'Deleted.' : 'That did not work, try again.');
    setBusy(false); router.refresh();
  }
  return (
    <div className="panel">
      <div className="account"><div className="who"><strong>Your likes</strong><small>Nobody else sees what you like, only the totals.</small></div><button className="btn" disabled={busy || !count} onClick={remove}>Delete all</button></div>
      <p role="status">{message}</p>
    </div>
  );
}
