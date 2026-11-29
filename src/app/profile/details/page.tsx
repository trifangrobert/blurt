import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DeleteLikes } from '@/components/DeleteLikes';
import { ProfileHeader } from '@/components/ProfileHeader';
import { PublicName } from '@/components/PublicName';
import { currentUser } from '@/lib/auth';
import { publicName } from '@/lib/profiles';
import { likedBy } from '@/lib/likes';
import { signInUrl } from '@/lib/next';
import { canUpload } from '@/lib/roles';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

export default async function ProfileDetailsPage() {
  const user = await currentUser();
  if (!user) redirect(signInUrl('/profile/details'));
  return (
    <main>
      <ProfileHeader user={user} current="/profile/details" />
      {canUpload(user.role) && <PublicName current={await publicName(user)} />}
      <DeleteLikes count={(await likedBy(user.id)).length} />
      <div className="panel">
        <div className="account">
          <div className="who"><small>Signed in as</small><strong>{user.name}</strong>{user.contact && <small>{user.contact}</small>}</div>
          <form method="post" action="/api/auth/logout"><button className="btn">Sign out</button></form>
        </div>
        <p className="hint">{canUpload(user.role) || user.request ? 'Only you and the admin can see this account.' : 'Only you can see this account. The admin sees it only if you ask to add sounds.'}</p>
      </div>
      <footer className="foot"><Link href="/privacy">Privacy</Link></footer>
    </main>
  );
}
