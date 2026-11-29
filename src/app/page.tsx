import { Mark } from '@/components/icons';
import { SoundBoard } from '@/components/SoundBoard';
import { listSounds } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export default async function Home() {
  return <main className="home"><header className="brand"><Mark /><h1>Blurt</h1></header><SoundBoard sounds={await listSounds()} /></main>;
}
