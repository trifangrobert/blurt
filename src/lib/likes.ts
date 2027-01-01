import { revalidateTag, unstable_cache } from 'next/cache';
import { q } from './db';
import type { Stats } from './stats';

export const SOUND_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Totals only, never who. Cached, so visitors do not wake the database. */
export const likeCounts = unstable_cache(
  async () => Object.fromEntries((await q<{ id: string; n: number }>('SELECT sound_id AS id, count(*)::int AS n FROM likes GROUP BY sound_id')).map((r) => [r.id, r.n])) as Record<string, number>,
  ['like-counts'], { tags: ['likes'], revalidate: 3600 },
);
export const likesChanged = () => revalidateTag('likes', { expire: 0 });

export const likedBy = async (user: string) => (await q<{ id: string }>('SELECT sound_id AS id FROM likes WHERE user_id = $1 ORDER BY at DESC, sound_id', [user])).map((r) => r.id);
/** Liking twice changes nothing. Unknown sounds are skipped. */
export const addLikes = (user: string, ids: string[]) => q(
  'INSERT INTO likes (user_id, sound_id) SELECT $1, id FROM sounds WHERE id = ANY($2::uuid[]) ON CONFLICT DO NOTHING', [user, ids]);
export const removeLike = (user: string, id: string) => q('DELETE FROM likes WHERE user_id = $1 AND sound_id = $2', [user, id]);
export const removeAllLikes = (user: string) => q('DELETE FROM likes WHERE user_id = $1', [user]);

export type LikeState = { signedIn: boolean; liked: string[]; counts: Record<string, number>; stats: Record<string, Stats>; /** What this person may change. */ editable: 'all' | string[]; direct: boolean };
