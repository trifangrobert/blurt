import Link from 'next/link';
import { Mark } from '@/components/icons';
import { SoundBoard } from '@/components/SoundBoard';
import { listSounds } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export default async function Home() {
  return <main className="home"><header className="brand"><Mark /><h1>Blurt</h1></header><SoundBoard sounds={await listSounds()} /><footer className="foot"><Link href="/upload">Add sounds</Link><Link href="/privacy">Privacy</Link></footer></main>;
}
