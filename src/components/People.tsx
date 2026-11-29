'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Person } from '@/lib/users';

const LABEL = { pending: 'Wants to add sounds', uploader: 'Uploader', declined: 'Declined' };

export function People({ title, people }: { title: string; people: Person[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [removing, setRemoving] = useState<string | null>(null);
  async function send(p: Person, method: 'PATCH' | 'DELETE', query = '', body?: object) {
    setBusy(true); setMessage('');
    const res = await fetch(`/api/admin/users/${encodeURIComponent(p.id)}${query}`, { method, ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) }).catch(() => null);
    if (!res?.ok) setMessage('That did not work, try again.');
    setBusy(false); setRemoving(null); router.refresh();
  }
  return (
    <section>
      <h2 className="section">{title}</h2>
      {!people.length && <p className="hint">Nobody yet. Friends can sign in at this page and request access.</p>}
      <ul className="list">{people.map((p) => (
        <li key={p.id} className="card person">
          {p.picture ? <img src={p.picture} alt="" width={44} height={44} referrerPolicy="no-referrer" /> : <span className="avatar" aria-hidden="true">{p.name.charAt(0)}</span>}
          <div className="who"><strong>{p.name}</strong><small>{p.contact}</small><small>{LABEL[p.status]}{p.sounds > 0 && `, ${p.sounds} sound${p.sounds === 1 ? '' : 's'}`}</small></div>
          <div className="choices">
            {removing === p.id ? <>
              <button className="btn" disabled={busy} onClick={() => send(p, 'DELETE')}>{p.sounds ? 'Keep their sounds' : 'Confirm'}</button>
              {p.sounds > 0 && <button className="btn" disabled={busy} onClick={() => confirm(`Delete ${p.sounds} sounds by ${p.name}? This cannot be undone.`) && send(p, 'DELETE', '?sounds=delete')}>Delete their sounds</button>}
              <button className="btn" disabled={busy} onClick={() => setRemoving(null)}>Back</button>
            </> : <>
              {p.status !== 'uploader' && <button className="btn primary" disabled={busy} onClick={() => send(p, 'PATCH', '', { status: 'uploader' })}>Approve</button>}
              {p.status === 'pending' && <button className="btn" disabled={busy} onClick={() => send(p, 'PATCH', '', { status: 'declined' })}>Decline</button>}
              {p.status !== 'pending' && <button className="btn" disabled={busy} onClick={() => setRemoving(p.id)}>Remove</button>}
            </>}
          </div>
        </li>
      ))}</ul>
      <p role="status" className="note">{message}</p>
    </section>
  );
}
