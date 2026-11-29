import { revalidateTag, unstable_cache } from 'next/cache';
import { q } from './db';

export type Stats = { plays: number; shares: number };
// Keeps one busy script from making a number silly.
const MOST_A_DAY = 2000;
const ADD = {
  play: `INSERT INTO counts AS c (sound_id, day, plays, shares) SELECT id, CURRENT_DATE, 1, 0 FROM sounds WHERE id = $1
    ON CONFLICT (sound_id, day) DO UPDATE SET plays = c.plays + 1 WHERE c.plays < ${MOST_A_DAY}`,
  share: `INSERT INTO counts AS c (sound_id, day, plays, shares) SELECT id, CURRENT_DATE, 0, 1 FROM sounds WHERE id = $1
    ON CONFLICT (sound_id, day) DO UPDATE SET shares = c.shares + 1 WHERE c.shares < ${MOST_A_DAY}`,
};
export type Kind = keyof typeof ADD;
export const isKind = (k: unknown): k is Kind => k === 'play' || k === 'share';
export const addCount = (id: string, kind: Kind) => q(ADD[kind], [id]);

/** Read again only after something was counted. A timed cache would show old numbers to the first visitor after it expires. */
export const allStats = unstable_cache(
  async () => Object.fromEntries((await q<Stats & { id: string }>('SELECT sound_id AS id, sum(plays)::int AS plays, sum(shares)::int AS shares FROM counts GROUP BY sound_id')).map(({ id, plays, shares }) => [id, { plays, shares }])) as Record<string, Stats>,
  ['stats-by-sound'], { tags: ['stats'], revalidate: 3600 },
);
export const statsChanged = () => revalidateTag('stats', { expire: 0 });
