import { useRouter } from 'next/navigation';
import { useState } from 'react';

export const errorOf = async (res: Response | null) => ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.';

export function useManage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  /** True when it was deleted. */
  async function remove(s: { id: string; title: string }, by = ''): Promise<boolean> {
    if (!confirm(`Delete "${s.title}"${by && ` by ${by}`}? Shared links to it will stop working.`)) return false;
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/sounds/${s.id}`, { method: 'DELETE' }).catch(() => null);
    setMessage(res?.ok ? 'Deleted.' : await errorOf(res));
    setBusy(false); router.refresh();
    return res?.ok ?? false;
  }
  return { busy, message, remove };
}
