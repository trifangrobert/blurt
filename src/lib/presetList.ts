// Read side only: keep the converter (and its large ffmpeg binary) out of page bundles.
import { revalidateTag, unstable_cache } from 'next/cache';
import { q } from './db';
import { keyOf, PRESETS } from './presets';

export type PadSound = { id: string; title: string; m4aUrl: string; author?: string | null; /** The set it belongs to, if any. */ set?: string };
export type PadSet = { id: string; name: string; sounds: PadSound[] };

const stored = unstable_cache(() => q<{ key: string; id: string; url: string }>('SELECT key, id, m4a_url AS url FROM preset_sounds'), ['preset-sounds'], { tags: ['presets'], revalidate: 3600 });
export const presetsChanged = () => revalidateTag('presets', { expire: 0 });
export const storedPresets = async () => (await stored()).map((r) => r.key);
/** In order, without sounds that were not added yet. */
export async function listPresets(): Promise<PadSet[]> {
  const by = new Map((await stored()).map((r) => [r.key, r]));
  return PRESETS.map(({ id, name, sounds }) => ({ id, name, sounds: sounds.flatMap((title) => {
    const r = by.get(keyOf(id, title));
    return r ? [{ id: r.id, title, m4aUrl: r.url, set: name }] : [];
  }) })).filter((s) => s.sounds.length);
}
