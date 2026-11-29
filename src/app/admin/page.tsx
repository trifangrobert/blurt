import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { AdminTabs } from '@/components/Tabs';
import { People } from '@/components/People';
import { currentUser } from '@/lib/auth';
import { signInUrl } from '@/lib/next';
import { circleName } from '@/lib/profiles';
import { listPeople } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

export default async function AdminPage() {
  const user = await currentUser();
  // Before loading anything: nobody else gets this data.
  if (!user) redirect(signInUrl('/admin'));
  if (user.role !== 'admin') redirect('/upload');
  const people = await listPeople(), waiting = people.filter((p) => p.status === 'pending');
  return (
    <main>
      <AccountHeader title="Admin" back="/" backLabel="All sounds" profileName={await circleName(user)} />
      <AdminTabs current="/admin" waiting={waiting.length} />
      <People title="Requests" people={waiting} empty="No requests waiting." />
      <People title="People" people={people.filter((p) => p.status !== 'pending')} empty="Nobody yet. Friends can request access on the Add sounds page." />
    </main>
  );
}
