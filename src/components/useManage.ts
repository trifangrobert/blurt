import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Crop } from '@/lib/crop';

export const errorOf = async (res: Response | null) => ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Network error, try again.';

export function useManage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  async function remove(s: { id: string; title: string }, by = '') {
    if (!confirm(`Delete "${s.title}"${by && ` by ${by}`}? Shared links to it will stop working.`)) return;
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/sounds/${s.id}`, { method: 'DELETE' }).catch(() => null);
    setMessage(res?.ok ? 'Deleted.' : await errorOf(res));
    setBusy(false); router.refresh();
  }
  /** True when the title was changed. */
  async function rename(id: string, title: string): Promise<boolean> {
    setBusy(true); setMessage('');
    const res = await fetch('/api/admin/rename', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, title }) }).catch(() => null);
    setMessage(res?.ok ? 'Renamed.' : await errorOf(res));
    setBusy(false); router.refresh();
    return res?.ok ?? false;
  }
  async function trim(id: string, { start, end }: Crop): Promise<boolean> {
    setBusy(true); setMessage('');
    const res = await fetch('/api/admin/trim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, start, end }) }).catch(() => null);
    setMessage(res?.ok ? 'Trimmed.' : await errorOf(res));
    setBusy(false); router.refresh();
    return res?.ok ?? false;
  }
  async function tag(id: string, tags: string[]): Promise<boolean> {
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/sounds/${id}/tags`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tags }) }).catch(() => null);
    setMessage(res?.ok ? 'Saved.' : await errorOf(res));
    setBusy(false); router.refresh();
    return res?.ok ?? false;
  }
  return { busy, message, remove, rename, tag, trim };
}
