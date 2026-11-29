import Link from 'next/link';
import type { User } from '@/lib/auth';
import { circleName } from '@/lib/profiles';
import { canUpload, type Role } from '@/lib/roles';
import { BackIcon } from './icons';
import { Tabs } from './Tabs';

const LABEL: Record<Role, string> = { admin: 'Admin', uploader: 'Uploader', member: 'Member' };

export async function ProfileHeader({ user, current }: { user: User; current: '/profile' | '/profile/liked' | '/profile/details' }) {
  const name = await circleName(user);
  return (
    <>
      <div className="topbar"><Link href="/" className="to-home"><BackIcon />All sounds</Link></div>
      <header className="me"><span className="face" aria-hidden="true">{[...name][0]}</span><div><h1>{name}</h1><p>{LABEL[user.role]}{user.request === 'pending' && ', waiting for approval'}</p></div></header>
      <Tabs label="Profile" current={current} tabs={[...(canUpload(user.role) ? [{ href: '/profile', label: 'Sounds' }] : []), { href: '/profile/liked', label: 'Liked' }, { href: '/profile/details', label: 'Profile' }]} />
    </>
  );
}
