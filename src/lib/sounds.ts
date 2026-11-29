import { createHash, randomUUID } from 'node:crypto';
import { changed, COLS } from './catalog';
import { convert } from './convert';
import { q } from './db';
import type { Step } from './limits';
import { slugify } from './slug';
import { putPrivate, putPublic, removePrivate, removePublic } from './storage';
import type { Sound } from './types';

async function freeSlug(title: string): Promise<string> {
  const base = slugify(title);
  const taken = new Set((await q<{ slug: string }>('SELECT slug FROM sounds WHERE slug LIKE $1', [`${base}%`])).map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** The caller must refresh the list with changed() from a place that allows it. */
export async function addSound(title: string, original: Buffer, uploadedBy: string, onStep: (s: Step) => void = () => {}): Promise<Sound> {
  const out = await convert(original, title, onStep);
  onStep('saving');
  const id = randomUUID(), slug = await freeSlug(title);
  const urls: string[] = [];
  let originalKey: string | null = null;
  // The content hash makes every URL unique: chat apps cache previews by URL.
  const store = async (ext: string, body: Buffer, type: string) => {
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 10);
    const url = await putPublic(`sounds/${id}/${hash}/${slug}.${ext}`, body, type);
    urls.push(url);
    return url;
  };
  try {
    originalKey = await putPrivate(`originals/${id}`, original);
    const m4aUrl = await store('m4a', out.m4a, 'audio/mp4');
    const mp4Url = await store('mp4', out.mp4, 'video/mp4');
    const imageUrl = await store('jpg', out.image, 'image/jpeg');
    const [row] = await q<Sound>(
      `INSERT INTO sounds (id, slug, title, duration_ms, m4a_url, mp4_url, image_url, original_key, uploaded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${COLS}`,
      [id, slug, title, out.durationMs, m4aUrl, mp4Url, imageUrl, originalKey, uploadedBy]);
    return row;
  } catch (e) {
    await Promise.allSettled([removePublic(urls), originalKey ? removePrivate(originalKey) : null]);
    throw e;
  }
}

export async function deleteSound(id: string): Promise<boolean> {
  const [row] = await q<{ m4a: string; mp4: string; image: string; original: string }>(
    'DELETE FROM sounds WHERE id = $1 RETURNING m4a_url AS m4a, mp4_url AS mp4, image_url AS image, original_key AS original', [id]);
  if (!row) return false;
  changed();
  const results = await Promise.allSettled([removePublic([row.m4a, row.mp4, row.image]), removePrivate(row.original)]);
  for (const r of results) if (r.status === 'rejected') console.error('file cleanup failed for', id, r.reason);
  return true;
}
