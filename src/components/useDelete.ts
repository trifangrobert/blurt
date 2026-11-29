import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function useDelete() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function remove(s: { id: string; title: string }, by = '') {
    if (!confirm(`Delete "${s.title}"${by && ` by ${by}`}? Shared links to it will stop working.`)) return;
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/sounds/${s.id}`, { method: 'DELETE' }).catch(() => null);
    setMessage(res?.ok ? 'Deleted.' : ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.');
    setBusy(false); router.refresh();
  }
  return { busy, message, remove };
}
