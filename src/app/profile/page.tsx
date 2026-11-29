import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { PublicName } from '@/components/PublicName';
import { SoundList } from '@/components/SoundList';
import { currentUser } from '@/lib/auth';
import { listOwn } from '@/lib/catalog';
import { publicName } from '@/lib/profiles';
import { canUpload } from '@/lib/roles';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

export default async function ProfilePage() {
  const user = await currentUser();
  if (!user) redirect('/upload');
  return (
    <main>
      <AccountHeader title="Profile" back="/" backLabel="All sounds" admin={user.role === 'admin' ? { waiting: await countWaiting() } : undefined} />
      {canUpload(user.role) && <>
        <PublicName current={await publicName(user)} />
        <SoundList title="Your sounds" sounds={await listOwn(user)} empty="Sounds you add will be listed here." />
      </>}
      <h2 className="section">Your account</h2>
      <div className="panel">
        <div className="who"><strong>{user.name}</strong>{user.contact && <small>{user.contact}</small>}</div>
        <p className="hint">This is the account you signed in with. It is not shown on your sounds.</p>
        <form method="post" action="/api/auth/logout"><button className="btn">Sign out</button></form>
      </div>
    </main>
  );
}
