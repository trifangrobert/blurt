import { changed } from '@/lib/catalog';
import { BadAudio } from '@/lib/convert';
import { parseCrop } from '@/lib/crop';
import { guard } from '@/lib/guard';
import { SOUND_ID } from '@/lib/likes';
import { titleOf, trimSound } from '@/lib/sounds';
import { DAILY_UPLOADS, takeUploadSlot } from '@/lib/users';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Keeps only a part of a sound that was already added. */
export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const { id, start, end } = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown; start?: unknown; end?: unknown };
  const crop = typeof start === 'number' && typeof end === 'number' ? parseCrop(String(start), String(end)) : null;
  if (!crop || crop === 'invalid') return fail('Choose the part to keep.', 400);
  // Uploaders can trim only their own sounds. Someone else's looks like it does not exist.
  const owner = user.role === 'admin' ? null : user.id;
  if (typeof id !== 'string' || !SOUND_ID.test(id) || (await titleOf(id, owner)) === null) return fail('Not found', 404);
  // It remakes everything, so it counts like an upload.
  if (user.role !== 'admin' && !(await takeUploadSlot(user.id))) return fail(`You can add, rename or trim ${DAILY_UPLOADS} sounds a day. Try again tomorrow.`, 429);
  try {
    if (!(await trimSound(id, owner, crop))) return fail('This sound was changed meanwhile. Try again.', 409);
  } catch (e) {
    if (e instanceof BadAudio) return fail(e.message, 422);
    console.error('trim failed', e);
    return fail('Something went wrong, the sound was not trimmed.', 500);
  }
  changed();
  return new Response(null, { status: 204 });
}
