import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Likes } from '@/components/Likes';
import { ProfileHeader } from '@/components/ProfileHeader';
import { SoundCard } from '@/components/SoundCard';
import { currentUser } from '@/lib/auth';
import { listSounds } from '@/lib/catalog';
import { likeState } from '@/lib/likeState';
import { signInUrl } from '@/lib/next';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Liked', robots: { index: false } };

export default async function LikedPage() {
  const user = await currentUser();
  if (!user) redirect(signInUrl('/profile/liked'));
  const state = await likeState(user), sounds = new Map((await listSounds()).map((s) => [s.id, s]));
  const liked = state.liked.flatMap((id) => sounds.get(id) ?? []);
  return (
    <main>
      <ProfileHeader user={user} current="/profile/liked" />
      <Likes state={state}><ul className="list">{liked.map((s) => <SoundCard key={s.id} sound={s} />)}</ul></Likes>
      {!liked.length && <p className="hint">Tap the heart on a sound to keep it here.</p>}
    </main>
  );
}
