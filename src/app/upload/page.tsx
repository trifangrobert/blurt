import type { Metadata } from 'next';
import Link from 'next/link';
import { Access } from '@/components/Access';
import { AccountHeader, SignOut } from '@/components/AccountHeader';
import { PublicName } from '@/components/PublicName';
import { SoundList } from '@/components/SoundList';
import { UploadForm } from '@/components/UploadForm';
import { currentUser, devLoginEnabled } from '@/lib/auth';
import { listOwn } from '@/lib/catalog';
import { publicName } from '@/lib/profiles';
import { canUpload } from '@/lib/roles';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Add sounds', robots: { index: false } };

export default async function UploadPage() {
  const user = await currentUser();
  return (
    <main>
      <AccountHeader title="Add sounds" back="/" backLabel="All sounds" admin={user?.role === 'admin' ? { waiting: await countWaiting() } : undefined} />
      {!user && (
        <div className="panel">
          <p className="lead">Want to add sounds?</p>
          <ol className="steps">
            <li>Sign in with Google.</li>
            <li>Request access.</li>
            <li>Once the admin approves you, come back here to upload.</li>
          </ol>
          <p className="hint">The admin will see your name, picture and email. You don’t need an account to listen or share.</p>
          {process.env.GOOGLE_CLIENT_ID ? <a className="btn primary" href="/api/auth/google">Sign in with Google</a> : <p>Sign-in is not set up.</p>}
          {devLoginEnabled() && (
            <form method="post" action="/api/auth/dev">
              <label>Local test password<input name="password" type="password" autoComplete="current-password" required /></label>
              <button className="btn primary">Sign in</button>
            </form>
          )}
          <p className="hint"><Link href="/privacy">Privacy</Link></p>
        </div>
      )}
      {user && !canUpload(user.role) && <Access id={user.id} role={user.role} />}
      {user && canUpload(user.role) && <>
        <UploadForm />
        <SoundList title="Your sounds" sounds={await listOwn(user)} empty="Sounds you add will be listed here." />
        <h2 className="section">Your name</h2>
        <PublicName current={await publicName(user)} />
      </>}
      {user && <SignOut name={user.name} />}
    </main>
  );
}
