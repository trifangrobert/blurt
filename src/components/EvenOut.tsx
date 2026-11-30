'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** For sounds from before loudness was evened out. Gone once they are all done. */
export function EvenOut({ ids }: { ids: string[] }) {
  const router = useRouter();
  const [at, setAt] = useState<{ n: number; of: number } | null>(null), [message, setMessage] = useState('');
  async function run() {
    let failed = 0;
    setMessage('');
    for (const [i, id] of ids.entries()) {
      setAt({ n: i + 1, of: ids.length });
      const res = await fetch('/api/admin/level', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null);
      // 409: someone else did it, renamed it or deleted it.
      if (!res?.ok && res?.status !== 409) failed++;
    }
    setAt(null);
    setMessage(failed ? `${failed} could not be changed. Try again.` : 'Done.');
    router.refresh();
  }
  if (!ids.length && !message) return null;
  return (
    <div className="evenout">
      {(ids.length > 0 || at) && <button className="btn" disabled={!!at} onClick={run}>{at ? `Evening out ${at.n} of ${at.of}` : 'Even out loudness of older sounds'}</button>}
      <p role="status" className="note">{message}</p>
    </div>
  );
}
