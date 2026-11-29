'use client';
import type { Managed } from '@/lib/catalog';
import { useDelete } from './useDelete';

export function SoundList({ title, sounds, empty }: { title: string; sounds: Managed[]; empty: string }) {
  const { busy, message, remove } = useDelete();
  return (
    <section>
      <h2 className="section">{title}</h2>
      {!sounds.length && <p className="hint">{empty}</p>}
      <ul className="list">{sounds.map((s) => (
        <li key={s.id} className="card row"><span>{s.title}</span><button className="btn" disabled={busy} aria-label={`Delete ${s.title}`} onClick={() => remove(s)}>Delete</button></li>
      ))}</ul>
      <p role="status" className="note">{message}</p>
    </section>
  );
}
