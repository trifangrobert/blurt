import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { EditSound } from '@/components/EditSound';
import { currentUser } from '@/lib/auth';
import { editable, findSound } from '@/lib/catalog';
import { signInUrl } from '@/lib/next';
import { circleName } from '@/lib/profiles';
import { listTags } from '@/lib/tags';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Edit sound', robots: { index: false } };

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, user = await currentUser();
  if (!user) redirect(signInUrl(`/s/${encodeURIComponent(slug)}/edit`));
  const sound = await findSound(slug), mine = await editable(user);
  // Someone else's looks like it does not exist, as when saving.
  if (!sound || (mine !== 'all' && !mine.includes(sound.id))) notFound();
  return (
    <main>
      <AccountHeader title="Edit sound" back="/" backLabel="All sounds" profileName={await circleName(user)} />
      <EditSound sound={sound} tags={await listTags()} />
    </main>
  );
}
