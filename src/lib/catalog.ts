// Read side only: keep the converter (and its large ffmpeg binary) out of page bundles.
import { revalidateTag, unstable_cache } from 'next/cache';
import { q } from './db';
import { adminAccounts } from './admins';
import type { User } from './auth';
import { canUpload } from './roles';
import type { Sound, Tag } from './types';

export const COLS = `id, slug, title, duration_ms AS "durationMs", m4a_url AS "m4aUrl", mp4_url AS "mp4Url", image_url AS "imageUrl"`;

// $1 is the admin's accounts.
const JOIN_NAME = `LEFT JOIN profiles p ON p.id = CASE WHEN s.uploader_id IS NULL OR s.uploader_id = ANY($1::text[]) THEN 'admin' ELSE s.uploader_id END`;

const TAGS = `COALESCE((SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'imageUrl', t.image_url) ORDER BY array_position(s.tags, t.id)) FROM tags t WHERE t.id = ANY(s.tags)), '[]') AS tags`;

export const listSounds = unstable_cache(
  // Only the chosen public name leaves the database, never account details.
  // Sounds from before roles existed have no uploader and belong to the admin.
  () => q<Sound>(`SELECT ${COLS.replace('id,', 's.id,')}, p.public_name AS author, ${TAGS} FROM sounds s ${JOIN_NAME}
    ORDER BY s.created_at DESC, s.id`, [adminAccounts()]), ['sounds-with-tags'], { tags: ['sounds'], revalidate: 3600 },
);
export const findSound = async (slug: string) => (await listSounds()).find((s) => s.slug === slug) ?? null;
export const changed = () => revalidateTag('sounds', { expire: 0 });

/** Account names (`by`) are filled in for the admin only. */
export type Managed = { id: string; title: string; slug: string; m4aUrl: string; tags: Tag[]; by?: string; author?: string | null };
const MANAGED = `SELECT id, title, slug, m4a_url AS "m4aUrl", ${TAGS} FROM sounds s`, NEWEST = 'ORDER BY created_at DESC, id';
/** Sounds from before loudness was evened out. */
export const listUneven = async () => (await q<{ id: string }>('SELECT id FROM sounds WHERE NOT leveled ORDER BY created_at DESC, id')).map((s) => s.id);
/** Admin only. Not cached and never public. */
export const listAll = () => q<Managed>(
  `SELECT s.id, s.title, s.slug, s.m4a_url AS "m4aUrl", s.uploaded_by AS by, p.public_name AS author, ${TAGS} FROM sounds s ${JOIN_NAME}
   ORDER BY s.created_at DESC, s.id`, [adminAccounts()]);
/** One person's sounds. The admin's cover both logins and sounds from before roles existed. */
export const listOwn = (u: User) => u.role === 'admin'
  ? q<Managed>(`${MANAGED} WHERE uploader_id IS NULL OR uploader_id = ANY($1::text[]) ${NEWEST}`, [adminAccounts()])
  : q<Managed>(`${MANAGED} WHERE uploader_id = $1 ${NEWEST}`, [u.id]);
/** The sounds someone may change. Only decides what is shown: saving checks it again. */
export async function editable(u: User): Promise<'all' | string[]> {
  if (u.role === 'admin') return 'all';
  return canUpload(u.role) ? (await q<{ id: string }>('SELECT id FROM sounds WHERE uploader_id = $1', [u.id])).map((r) => r.id) : [];
}
