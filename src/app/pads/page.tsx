import type { Metadata } from 'next';
import { AccountHeader } from '@/components/AccountHeader';
import { Pads } from '@/components/Pads';
import { listSounds } from '@/lib/catalog';
import { likeCounts } from '@/lib/likes';
import { popularity } from '@/lib/popular';
import { allStats } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pads', description: 'Play sounds together' };

const SIZE = 12;

export default async function PadsPage() {
  const [sounds, stats, likes] = [await listSounds(), await allStats(), await likeCounts()];
  const score = (id: string) => popularity(stats[id], likes[id]);
  const popular = [...sounds].sort((a, b) => score(b.id) - score(a.id));
  return (
    <main className="pads-page">
      <AccountHeader title="Pads" back="/" backLabel="All sounds" />
      {popular.length ? <Pads sounds={popular} size={SIZE} /> : <p className="empty">No sounds yet.</p>}
    </main>
  );
}
