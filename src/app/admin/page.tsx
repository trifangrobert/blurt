import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { People } from '@/components/People';
import { SoundList } from '@/components/SoundList';
import { currentUser } from '@/lib/auth';
import { listAll } from '@/lib/catalog';
import { publicName } from '@/lib/profiles';
import { listPeople } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

export default async function AdminPage() {
  const user = await currentUser();
  // Before loading anything: nobody else gets this data.
  if (user?.role !== 'admin') redirect('/upload');
  const people = await listPeople(), waiting = people.filter((p) => p.status === 'pending');
  return (
    <main>
      <AccountHeader title="Admin" back="/upload" backLabel="Add sounds" profileName={(await publicName(user)) || user.name} />
      <People title="Requests" people={waiting} empty="No requests waiting." />
      <People title="People" people={people.filter((p) => p.status !== 'pending')} empty="Nobody yet. Friends can request access on the Add sounds page." />
      <SoundList title="All sounds" sounds={await listAll()} showBy empty="No sounds yet." />
    </main>
  );
}
