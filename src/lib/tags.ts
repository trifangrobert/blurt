import { createHash, randomUUID } from 'node:crypto';
import { q } from './db';
import { MAX_TAG_NAME, MAX_TAGS } from './limits';
import { putPublic, removePublic } from './storage';
import type { Tag } from './types';

export const BAD_TAG_NAME = `Tag names must be 1 to ${MAX_TAG_NAME} characters.`;
export function cleanTagName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // Macs write accents in file names as separate characters.
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  return name && name.length <= MAX_TAG_NAME ? name : null;
}
/** At most three known-looking ids, each once. Null when that is not what was sent. */
export function cleanTags(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || !raw.every((id) => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id))) return null;
  const ids = [...new Set(raw as string[])];
  return ids.length <= MAX_TAGS ? ids : null;
}
/** Only stickers the browser made: a PNG of a sensible size. */
export function isSticker(b: Buffer): boolean {
  if (b.length < 33 || b.toString('latin1', 0, 8) !== '\x89PNG\r\n\x1a\n' || b.toString('latin1', 12, 16) !== 'IHDR') return false;
  const width = b.readUInt32BE(16), height = b.readUInt32BE(20);
  return width > 0 && height > 0 && width <= 640 && height <= 640;
}

export const listTags = () => q<Tag & { sounds: number }>(
  `SELECT t.id, t.name, t.image_url AS "imageUrl", (SELECT count(*)::int FROM sounds s WHERE t.id = ANY(s.tags)) AS sounds FROM tags t ORDER BY lower(t.name)`);

/** A name that is already there gets the new picture, and keeps its sounds. */
export async function saveTag(name: string, sticker: Buffer): Promise<void> {
  const id = randomUUID(), url = await putPublic(`tags/${id}/${createHash('sha256').update(sticker).digest('hex').slice(0, 10)}.png`, sticker, 'image/png');
  let old: string | undefined;
  try {
    old = (await q<{ url: string }>('SELECT image_url AS url FROM tags WHERE lower(name) = lower($1)', [name]))[0]?.url;
    await q('INSERT INTO tags (id, name, image_url) VALUES ($1, $2, $3) ON CONFLICT (lower(name)) DO UPDATE SET name = EXCLUDED.name, image_url = EXCLUDED.image_url', [id, name, url]);
  } catch (e) {
    await removePublic([url]).catch(() => {});
    throw e;
  }
  if (old) await removePublic([old]).catch((e) => console.error('file cleanup failed for tag', name, e));
}
export async function renameTag(id: string, name: string): Promise<'ok' | 'taken' | 'missing'> {
  if ((await q('SELECT 1 FROM tags WHERE lower(name) = lower($2) AND id <> $1', [id, name])).length) return 'taken';
  return (await q('UPDATE tags SET name = $2 WHERE id = $1 RETURNING id', [id, name])).length ? 'ok' : 'missing';
}
export async function deleteTag(id: string): Promise<boolean> {
  const [row] = await q<{ url: string }>(
    'WITH off AS (UPDATE sounds SET tags = array_remove(tags, $1) WHERE $1 = ANY(tags)) DELETE FROM tags WHERE id = $1 RETURNING image_url AS url', [id]);
  if (!row) return false;
  await removePublic([row.url]).catch((e) => console.error('file cleanup failed for tag', id, e));
  return true;
}
/** Replaces a sound's tags. Tags deleted meanwhile are left out. False when there is no such sound, or it is not theirs. */
export async function tagSound(id: string, owner: string | null, tags: string[]): Promise<boolean> {
  return (await q(
    `UPDATE sounds SET tags = ARRAY(SELECT t.id FROM tags t WHERE t.id = ANY($3::text[]) ORDER BY array_position($3::text[], t.id))
     WHERE id = $1 AND ($2::text IS NULL OR uploader_id = $2) RETURNING id`, [id, owner, tags])).length > 0;
}
/** Sounds that have three other tags already are left as they are. False when there is no such tag. */
export async function tagMany(id: string, add: string[], remove: string[]): Promise<boolean> {
  return (await q(
    `WITH tag AS (SELECT id FROM tags WHERE id = $1),
     changed AS (UPDATE sounds s SET tags = CASE WHEN tag.id = ANY(s.tags) THEN array_remove(s.tags, tag.id) ELSE array_append(s.tags, tag.id) END FROM tag
       WHERE (s.id = ANY($2::uuid[]) AND NOT tag.id = ANY(s.tags) AND cardinality(s.tags) < ${MAX_TAGS}) OR (s.id = ANY($3::uuid[]) AND tag.id = ANY(s.tags)))
     SELECT id FROM tag`, [id, add, remove])).length > 0;
}
