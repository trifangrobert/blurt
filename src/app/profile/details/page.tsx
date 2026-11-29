import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ProfileHeader } from '@/components/ProfileHeader';
import { PublicName } from '@/components/PublicName';
import { currentUser } from '@/lib/auth';
import { publicName } from '@/lib/profiles';
import { canUpload } from '@/lib/roles';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

export default async function ProfileDetailsPage() {
  const user = await currentUser();
  if (!user) redirect('/upload');
  return (
    <main>
      <ProfileHeader user={user} current="/profile/details" />
      {canUpload(user.role) && <PublicName current={await publicName(user)} />}
      <div className="panel">
        <div className="account">
          <div className="who"><small>Signed in as</small><strong>{user.name}</strong>{user.contact && <small>{user.contact}</small>}</div>
          <form method="post" action="/api/auth/logout"><button className="btn">Sign out</button></form>
        </div>
        <p className="hint">Only you and the admin can see this account.</p>
      </div>
      <footer className="foot"><Link href="/privacy">Privacy</Link></footer>
    </main>
  );
}
