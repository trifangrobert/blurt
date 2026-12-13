import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { UploadIcon } from '@/components/icons';
import { ProfileHeader } from '@/components/ProfileHeader';
import { SoundList } from '@/components/SoundList';
import { currentUser } from '@/lib/auth';
import { listOwn } from '@/lib/catalog';
import { signInUrl } from '@/lib/next';
import { canUpload } from '@/lib/roles';
import { listTags } from '@/lib/tags';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your sounds', robots: { index: false } };

export default async function ProfileSoundsPage() {
  const user = await currentUser();
  if (!user) redirect(signInUrl('/profile'));
  if (!canUpload(user.role)) redirect('/profile/liked');
  return (
    <main>
      <ProfileHeader user={user} current="/profile" />
      <SoundList sounds={await listOwn(user)} tags={await listTags()} searchLabel="Search your sounds" empty="Sounds you add will be listed here." />
      <Link href="/upload" className="btn add"><UploadIcon />Upload a sound</Link>
    </main>
  );
}
