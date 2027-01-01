import { createHash, randomUUID } from 'node:crypto';
import { changed, COLS } from './catalog';
import { convert, remake, trim } from './convert';
import type { Crop } from './crop';
import { q } from './db';
import type { Step } from './limits';
import { newLinkId, slugify } from './slug';
import { putPrivate, putPublic, readPrivate, removePrivate, removePublic, replacePublic } from './storage';
import type { Sound } from './types';

/** The caller must refresh the list with changed() from a place that allows it. */
export async function addSound(title: string, original: Buffer, crop: Crop | null, by: { id: string; name: string }, onStep: (s: Step) => void = () => {}): Promise<Sound> {
  const out = await convert(original, title, crop, onStep);
  onStep('saving');
  const id = randomUUID(), slug = newLinkId(), name = slugify(title);
  const urls: string[] = [];
  let originalKey: string | null = null;
  // The content hash makes every URL unique: chat apps cache previews by URL.
  const store = async (ext: string, body: Buffer, type: string) => {
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 10);
    const url = await putPublic(`sounds/${id}/${hash}/${name}.${ext}`, body, type);
    urls.push(url);
    return url;
  };
  try {
    originalKey = await putPrivate(`originals/${id}`, out.cropped ?? original);
    const m4aUrl = await store('m4a', out.m4a, 'audio/mp4');
    const mp4Url = await store('mp4', out.mp4, 'video/mp4');
    const imageUrl = await store('jpg', out.image, 'image/jpeg');
    const [row] = await q<Sound>(
      `INSERT INTO sounds (id, slug, title, duration_ms, m4a_url, mp4_url, image_url, original_key, uploaded_by, uploader_id, leveled)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true) RETURNING ${COLS}`,
      [id, slug, title, out.durationMs, m4aUrl, mp4Url, imageUrl, originalKey, by.name, by.id]);
    return row;
  } catch (e) {
    await Promise.allSettled([removePublic(urls), originalKey ? removePrivate(originalKey) : null]);
    throw e;
  }
}

/** Null when there is no such sound, or it is not theirs. */
export async function titleOf(id: string, owner: string | null): Promise<string | null> {
  return (await q<{ title: string }>('SELECT title FROM sounds WHERE id = $1 AND ($2::text IS NULL OR uploader_id = $2)', [id, owner]))[0]?.title ?? null;
}
/** Draws a new card and video. The audio and the link stay, so earlier messages keep working. */
export async function renameSound(id: string, owner: string | null, title: string): Promise<boolean> {
  const [old] = await q<{ mp4: string; image: string; original: string; leveled: boolean }>(
    'SELECT leveled, mp4_url AS mp4, image_url AS image, original_key AS original FROM sounds WHERE id = $1 AND ($2::text IS NULL OR uploader_id = $2)', [id, owner]);
  if (!old) return false;
  const out = await remake(await readPrivate(old.original), title, old.leveled);
  // A new folder every time: the old files are removed, and must never be these.
  const folder = `sounds/${id}/${randomUUID().slice(0, 13)}`, name = slugify(title), urls: string[] = [];
  let saved = false;
  try {
    urls.push(await putPublic(`${folder}/${name}.mp4`, out.mp4, 'video/mp4'));
    urls.push(await putPublic(`${folder}/${name}.jpg`, out.image, 'image/jpeg'));
    // Only if nobody renamed or deleted it meanwhile.
    saved = (await q('UPDATE sounds SET title = $3, mp4_url = $4, image_url = $5 WHERE id = $1 AND mp4_url = $2 AND ($6::text IS NULL OR uploader_id = $6) RETURNING id', [id, old.mp4, title, urls[0], urls[1], owner])).length > 0;
  } finally {
    const gone = await Promise.allSettled([removePublic(saved ? [old.mp4, old.image] : urls)]);
    for (const r of gone) if (r.status === 'rejected') console.error('file cleanup failed for', id, r.reason);
  }
  return saved;
}

/** Makes the audio and video again with even loudness. The card and link stay. False when there is nothing to do, or it changed meanwhile. */
export async function levelSound(id: string): Promise<boolean> {
  const [old] = await q<{ title: string; m4a: string; mp4: string; original: string }>(
    'SELECT title, m4a_url AS m4a, mp4_url AS mp4, original_key AS original FROM sounds WHERE id = $1 AND NOT leveled', [id]);
  if (!old) return false;
  const out = await remake(await readPrivate(old.original), old.title, true);
  const folder = `sounds/${id}/${randomUUID().slice(0, 13)}`, name = slugify(old.title), urls: string[] = [];
  let saved = false;
  try {
    urls.push(await putPublic(`${folder}/${name}.m4a`, out.m4a, 'audio/mp4'));
    urls.push(await putPublic(`${folder}/${name}.mp4`, out.mp4, 'video/mp4'));
    saved = (await q('UPDATE sounds SET m4a_url = $3, mp4_url = $4, old_m4a_url = $5, leveled = true WHERE id = $1 AND mp4_url = $2 AND NOT leveled RETURNING id', [id, old.mp4, urls[0], urls[1], old.m4a])).length > 0;
  } finally {
    const gone = await Promise.allSettled([removePublic(saved ? [old.mp4] : urls)]);
    for (const r of gone) if (r.status === 'rejected') console.error('file cleanup failed for', id, r.reason);
  }
  return saved;
}

/** Keeps only a part, for good. The link stays, and so do the addresses in earlier messages, which then play the part too. */
export async function trimSound(id: string, owner: string | null, crop: Crop): Promise<boolean> {
  const [old] = await q<{ title: string; m4a: string; mp4: string; image: string; original: string; leveled: boolean; before: string | null; urls: string[] }>(
    'SELECT title, leveled, m4a_url AS m4a, mp4_url AS mp4, image_url AS image, original_key AS original, old_m4a_url AS before, old_urls AS urls FROM sounds WHERE id = $1 AND ($2::text IS NULL OR uploader_id = $2)', [id, owner]);
  if (!old) return false;
  const out = await trim(await readPrivate(old.original), old.title, crop, old.leveled);
  // New addresses for Blurt itself: browsers keep what they already played for a year.
  const part = randomUUID().slice(0, 13), folder = `sounds/${id}/${part}`, name = slugify(old.title), key = `originals/${id}-${part}`, urls: string[] = [], earlier = [...old.urls, old.m4a, old.mp4];
  let saved = false;
  try {
    await putPrivate(key, out.cropped!);
    urls.push(await putPublic(`${folder}/${name}.m4a`, out.m4a, 'audio/mp4'));
    urls.push(await putPublic(`${folder}/${name}.mp4`, out.mp4, 'video/mp4'));
    urls.push(await putPublic(`${folder}/${name}.jpg`, out.image, 'image/jpeg'));
    // Only if nobody changed or deleted it meanwhile.
    saved = (await q('UPDATE sounds SET m4a_url = $4, mp4_url = $5, image_url = $6, original_key = $7, duration_ms = $8, old_urls = $9::text[] WHERE id = $1 AND mp4_url = $2 AND original_key = $3 RETURNING id',
      [id, old.mp4, old.original, ...urls, key, out.durationMs, earlier])).length > 0;
  } finally {
    const all = old.before ? [...earlier, old.before] : earlier;
    const tidy = await Promise.allSettled(saved
      ? [removePublic([old.image]), removePrivate(old.original), ...all.map((u) => (u.endsWith('.mp4') ? replacePublic(u, out.mp4, 'video/mp4') : replacePublic(u, out.m4a, 'audio/mp4')))]
      : [removePublic(urls), removePrivate(key)]);
    for (const r of tidy) if (r.status === 'rejected') console.error('file cleanup failed for', id, r.reason);
  }
  return saved;
}

/** With an owner, deletes only if the sound is theirs. */
export async function deleteSound(id: string, owner: string | null = null): Promise<boolean> {
  const [row] = await q<{ m4a: string; mp4: string; image: string; original: string; before: string | null; urls: string[] }>(
    'DELETE FROM sounds WHERE id = $1 AND ($2::text IS NULL OR uploader_id = $2) RETURNING m4a_url AS m4a, mp4_url AS mp4, image_url AS image, original_key AS original, old_m4a_url AS before, old_urls AS urls', [id, owner]);
  if (!row) return false;
  changed();
  const results = await Promise.allSettled([removePublic([row.m4a, row.mp4, row.image, ...row.urls, ...(row.before ? [row.before] : [])]), removePrivate(row.original)]);
  for (const r of results) if (r.status === 'rejected') console.error('file cleanup failed for', id, r.reason);
  return true;
}

export async function deleteSoundsOf(owner: string): Promise<void> {
  for (const { id } of await q<{ id: string }>('SELECT id FROM sounds WHERE uploader_id = $1', [owner])) await deleteSound(id, owner);
}
