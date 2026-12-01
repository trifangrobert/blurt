import { createHash, randomUUID } from 'node:crypto';
import { convert } from './convert';
import { q } from './db';
import { putPublic, removePublic } from './storage';

/** Replaces the one that is there. Only the audio is kept: these have no card, video or page. */
export async function savePreset(key: string, file: Buffer): Promise<void> {
  const { m4a } = await convert(file, key, null), id = randomUUID();
  const url = await putPublic(`presets/${key}/${createHash('sha256').update(m4a).update(id).digest('hex').slice(0, 10)}.m4a`, m4a, 'audio/mp4');
  let old: string | undefined;
  try {
    old = (await q<{ url: string }>('SELECT m4a_url AS url FROM preset_sounds WHERE key = $1', [key]))[0]?.url;
    await q('INSERT INTO preset_sounds (key, id, m4a_url) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET id = EXCLUDED.id, m4a_url = EXCLUDED.m4a_url', [key, id, url]);
  } catch (e) {
    await removePublic([url]).catch(() => {});
    throw e;
  }
  if (old) await removePublic([old]).catch((e) => console.error('file cleanup failed for', key, e));
}
