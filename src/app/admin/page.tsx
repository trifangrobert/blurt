import type { Metadata } from 'next';
import Link from 'next/link';
import { BackIcon, Mark } from '@/components/icons';
import { Admin } from '@/components/Admin';
import { currentUser, devLoginEnabled } from '@/lib/auth';
import { listSounds } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

export default async function AdminPage() {
  const user = await currentUser();
  return (
    <main>
      <Link href="/" className="to-home"><BackIcon />All sounds</Link>
      <header className="brand"><Mark /><h1><Link href="/">Blurt</Link> admin</h1></header>
      {user ? <Admin name={user.name} sounds={await listSounds()} /> : (
        <div className="panel">
          {process.env.GITHUB_CLIENT_ID && <a className="btn primary" href="/api/auth/login">Sign in with GitHub</a>}
          {devLoginEnabled() && (
            <form method="post" action="/api/auth/dev">
              <label>Local test password<input name="password" type="password" autoComplete="current-password" required /></label>
              <button className="btn primary">Sign in</button>
            </form>
          )}
        </div>
      )}
    </main>
  );
}
