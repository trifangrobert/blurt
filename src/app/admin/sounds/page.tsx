import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { AdminTabs } from '@/components/Tabs';
import { EvenOut } from '@/components/EvenOut';
import { PadSets } from '@/components/PadSets';
import { SoundList } from '@/components/SoundList';
import { currentUser } from '@/lib/auth';
import { listAll, listUneven } from '@/lib/catalog';
import { signInUrl } from '@/lib/next';
import { storedPresets } from '@/lib/presetList';
import { circleName } from '@/lib/profiles';
import { listTags } from '@/lib/tags';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin sounds', robots: { index: false } };

export default async function AdminSoundsPage() {
  const user = await currentUser();
  // Before loading anything: nobody else gets this data.
  if (!user) redirect(signInUrl('/admin/sounds'));
  if (user.role !== 'admin') redirect('/upload');
  return (
    <main>
      <AccountHeader title="Admin" back="/" backLabel="All sounds" profileName={await circleName(user)} />
      <AdminTabs current="/admin/sounds" waiting={await countWaiting()} />
      <EvenOut ids={await listUneven()} />
      <PadSets have={(await storedPresets()).length} />
      <SoundList sounds={await listAll()} tags={await listTags()} searchLabel="Search title or person" empty="No sounds yet." />
    </main>
  );
}
