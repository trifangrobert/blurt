import Link from 'next/link';
import { AdminLink, ProfileLink } from '@/components/AccountHeader';
import { Mark, PadsIcon, UploadIcon } from '@/components/icons';
import { Likes } from '@/components/Likes';
import { SoundBoard } from '@/components/SoundBoard';
import { currentUser } from '@/lib/auth';
import { listSounds } from '@/lib/catalog';
import { likeState } from '@/lib/likeState';
import { circleName } from '@/lib/profiles';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const user = await currentUser();
  return (
    <main className="home">
      <header className="brand">
        <Mark /><h1>Blurt</h1>
        <Link href="/pads" className="btn to-pads" aria-label="Pads"><PadsIcon /><span className="label">Pads</span></Link>
        <Link href="/upload" className="btn to-upload" aria-label="Upload"><UploadIcon /><span className="label">Upload</span></Link>
        {user?.role === 'admin' && <AdminLink waiting={await countWaiting()} />}
        {!user && <Link href="/signin" className="btn to-signin">Sign in</Link>}
        {user && <ProfileLink name={await circleName(user)} />}
      </header>
      <Likes state={await likeState(user)}><SoundBoard sounds={await listSounds()} /></Likes>
      <footer className="foot"><Link href="/privacy">Privacy</Link></footer>
    </main>
  );
}
