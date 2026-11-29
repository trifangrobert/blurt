import Link from 'next/link';
import { ProfileLink } from '@/components/AccountHeader';
import { Mark, UploadIcon } from '@/components/icons';
import { SoundBoard } from '@/components/SoundBoard';
import { currentUser } from '@/lib/auth';
import { listSounds } from '@/lib/catalog';
import { circleName } from '@/lib/profiles';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const user = await currentUser();
  return (
    <main className="home">
      <header className="brand">
        <Mark /><h1>Blurt</h1>
        <Link href="/upload" className="btn to-upload"><UploadIcon />Upload</Link>
        {user && <ProfileLink name={await circleName(user)} />}
      </header>
      <SoundBoard sounds={await listSounds()} />
      <footer className="foot"><Link href="/privacy">Privacy</Link></footer>
    </main>
  );
}
