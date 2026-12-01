import type { Metadata } from 'next';
import { AccountHeader } from '@/components/AccountHeader';
import { Pads } from '@/components/Pads';
import { currentUser } from '@/lib/auth';
import { listSounds } from '@/lib/catalog';
import { likeCounts } from '@/lib/likes';
import { popularity } from '@/lib/popular';
import { listPresets } from '@/lib/presetList';
import { canUpload } from '@/lib/roles';
import { allStats } from '@/lib/stats';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pads', description: 'Play sounds together' };

const SIZE = 12;

export default async function PadsPage() {
  const user = await currentUser();
  const [sounds, stats, likes] = [await listSounds(), await allStats(), await likeCounts()], presets = await listPresets();
  const score = (id: string) => popularity(stats[id], likes[id]);
  const popular = [...sounds].sort((a, b) => score(b.id) - score(a.id));
  return (
    <main className="pads-page">
      <AccountHeader title="Pads" back="/" backLabel="All sounds" />
      {popular.length || presets.length ? <Pads sets={[...(popular.length ? [{ id: 'popular', name: 'Popular', sounds: popular }] : []), ...presets]} size={SIZE} canAdd={user !== null && canUpload(user.role)} /> : <p className="empty">No sounds yet.</p>}
    </main>
  );
}
