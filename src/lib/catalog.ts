// Read side only: keep the converter (and its large ffmpeg binary) out of page bundles.
import { revalidateTag, unstable_cache } from 'next/cache';
import { q } from './db';
import type { Sound } from './types';

export const COLS = `id, slug, title, duration_ms AS "durationMs", m4a_url AS "m4aUrl", mp4_url AS "mp4Url", image_url AS "imageUrl"`;

export const listSounds = unstable_cache(
  () => q<Sound>(`SELECT ${COLS} FROM sounds ORDER BY created_at DESC, id`), ['sounds'], { tags: ['sounds'], revalidate: 3600 },
);
export const findSound = async (slug: string) => (await listSounds()).find((s) => s.slug === slug) ?? null;
export const changed = () => revalidateTag('sounds', { expire: 0 });

export type Managed = { id: string; title: string; by: string };
/** For the admin page: everything, or one person's sounds. Not cached and never public. */
export const listManaged = (owner: string | null) => q<Managed>(
  `SELECT id, title, uploaded_by AS by FROM sounds WHERE $1::text IS NULL OR uploader_id = $1 ORDER BY created_at DESC, id`, [owner]);
