import type { Metadata } from 'next';
import Link from 'next/link';
import { Access } from '@/components/Access';
import { Admin } from '@/components/Admin';
import { BackIcon, Mark } from '@/components/icons';
import { People } from '@/components/People';
import { currentUser, devLoginEnabled } from '@/lib/auth';
import { listManaged } from '@/lib/catalog';
import { canUpload } from '@/lib/roles';
import { listPeople } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Add sounds', robots: { index: false } };

export default async function AdminPage() {
  const user = await currentUser();
  const admin = user?.role === 'admin';
  const people = admin ? await listPeople() : [];
  // Waiting requests go on top, so a long list of sounds cannot hide them.
  const waiting = people.filter((p) => p.status === 'pending');
  return (
    <main>
      <Link href="/" className="to-home"><BackIcon />All sounds</Link>
      <header className="brand"><Mark /><h1><Link href="/">Blurt</Link>{admin && ' admin'}</h1></header>
      {!user && (
        <div className="panel">
          {process.env.GOOGLE_CLIENT_ID && <a className="btn primary" href="/api/auth/google">Sign in with Google</a>}
          {process.env.GITHUB_CLIENT_ID && <a className="btn" href="/api/auth/login">Sign in with GitHub</a>}
          {devLoginEnabled() && (
            <form method="post" action="/api/auth/dev">
              <label>Local test password<input name="password" type="password" autoComplete="current-password" required /></label>
              <button className="btn primary">Sign in</button>
            </form>
          )}
          <p className="hint">You only need to sign in to add sounds. <Link href="/privacy">Privacy</Link></p>
        </div>
      )}
      {user && !canUpload(user.role) && <Access id={user.id} name={user.name} role={user.role} />}
      {waiting.length > 0 && <People title="Requests" people={waiting} />}
      {user && canUpload(user.role) && <Admin name={user.name} sounds={await listManaged(admin ? null : user.id)} showBy={admin} />}
      {admin && <People title="People" people={people.filter((p) => p.status !== 'pending')} />}
    </main>
  );
}
