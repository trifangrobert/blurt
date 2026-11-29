import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { AdminTabs } from '@/components/AdminTabs';
import { AllSounds } from '@/components/AllSounds';
import { currentUser } from '@/lib/auth';
import { listAll } from '@/lib/catalog';
import { circleName } from '@/lib/profiles';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin sounds', robots: { index: false } };

export default async function AdminSoundsPage() {
  const user = await currentUser();
  // Before loading anything: nobody else gets this data.
  if (user?.role !== 'admin') redirect('/upload');
  return (
    <main>
      <AccountHeader title="Admin" back="/" backLabel="All sounds" profileName={await circleName(user)} />
      <AdminTabs current="sounds" waiting={await countWaiting()} />
      <AllSounds sounds={await listAll()} />
    </main>
  );
}
