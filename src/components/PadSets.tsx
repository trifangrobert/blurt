'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PRESET_KEYS } from '@/lib/presets';

/** Adds the sounds of the pad sets, all files at once. The file's name says which one it is. */
export function PadSets({ have }: { have: number }) {
  const router = useRouter();
  const [at, setAt] = useState<{ n: number; of: number } | null>(null), [message, setMessage] = useState('');
  async function add(files: File[]) {
    const known = files.flatMap((file) => { const key = file.name.replace(/\.[^.]*$/, '').toLowerCase(); return PRESET_KEYS.includes(key) ? [{ key, file }] : []; });
    const failed: string[] = [];
    setMessage('');
    for (const [i, { key, file }] of known.entries()) {
      setAt({ n: i + 1, of: known.length });
      const body = new FormData();
      body.set('key', key); body.set('file', file);
      const res = await fetch('/api/admin/presets', { method: 'POST', body }).catch(() => null);
      if (!res?.ok) failed.push(file.name);
    }
    setAt(null);
    const skipped = files.length - known.length;
    setMessage([known.length > failed.length && `Added ${known.length - failed.length}.`, failed.length > 0 && `Not added: ${failed.join(', ')}.`, skipped > 0 && `${skipped} not part of a pad set.`].filter(Boolean).join(' '));
    router.refresh();
  }
  return (
    <div className="padsets">
      <label className="btn">{at ? `Adding ${at.n} of ${at.of}` : `Pad sets: ${have} of ${PRESET_KEYS.length} sounds`}<input type="file" multiple accept=".wav,.mp3,.m4a,.ogg" aria-label="Add pad set sounds" disabled={!!at} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) add(files); }} /></label>
      <p role="status" className="note">{message}</p>
    </div>
  );
}
