import { BadAudio } from '@/lib/convert';
import { guard } from '@/lib/guard';
import { MAX_BYTES } from '@/lib/limits';
import { presetsChanged } from '@/lib/presetList';
import { PRESET_KEYS } from '@/lib/presets';
import { savePreset } from '@/lib/presetSounds';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** One sound of a pad set. */
export async function POST(req: Request) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const length = Number(req.headers.get('content-length'));
  if (!length || length > MAX_BYTES + 64 * 1024) return fail('Files can be at most 4 MB.', 413);
  const form = await req.formData().catch(() => null), file = form?.get('file'), key = form?.get('key');
  if (!(file instanceof File) || typeof key !== 'string' || !PRESET_KEYS.includes(key)) return fail('That is not a sound of a pad set.', 400);
  try { await savePreset(key, Buffer.from(await file.arrayBuffer())); }
  catch (e) {
    if (e instanceof BadAudio) return fail(e.message, 400);
    console.error('pad set sound failed', key, e);
    return fail('Something went wrong while adding the sound.', 500);
  }
  presetsChanged();
  return new Response(null, { status: 204 });
}
