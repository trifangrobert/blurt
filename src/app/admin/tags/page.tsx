import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { AdminTabs } from '@/components/Tabs';
import { TagList } from '@/components/TagList';
import { currentUser } from '@/lib/auth';
import { listAll } from '@/lib/catalog';
import { signInUrl } from '@/lib/next';
import { circleName } from '@/lib/profiles';
import { listTags } from '@/lib/tags';
import { countWaiting } from '@/lib/users';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin tags', robots: { index: false } };

export default async function AdminTagsPage() {
  const user = await currentUser();
  if (!user) redirect(signInUrl('/admin/tags'));
  if (user.role !== 'admin') redirect('/upload');
  return (
    <main>
      <AccountHeader title="Admin" back="/" backLabel="All sounds" profileName={await circleName(user)} />
      <AdminTabs current="/admin/tags" waiting={await countWaiting()} />
      <TagList tags={await listTags()} sounds={await listAll()} />
    </main>
  );
}
