import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { SOUND_ID } from '@/lib/likes';
import { renameSound, titleOf } from '@/lib/sounds';
import { BAD_TITLE, cleanTitle } from '@/lib/title';
import { DAILY_UPLOADS, takeUploadSlot } from '@/lib/users';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const { id, title: raw } = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown; title?: unknown };
  const title = cleanTitle(raw);
  if (!title) return fail(BAD_TITLE, 400);
  // Uploaders can rename only their own sounds. Someone else's looks like it does not exist.
  const owner = user.role === 'admin' ? null : user.id;
  const now = typeof id === 'string' && SOUND_ID.test(id) ? await titleOf(id, owner) : null;
  if (now === null) return fail('Not found', 404);
  if (now === title) return new Response(null, { status: 204 });
  // It remakes the card and video, so it counts like an upload.
  if (user.role !== 'admin' && !(await takeUploadSlot(user.id))) return fail(`You can add, rename or trim ${DAILY_UPLOADS} sounds a day. Try again tomorrow.`, 429);
  try {
    if (!(await renameSound(id as string, owner, title))) return fail('This sound was changed meanwhile. Try again.', 409);
  } catch (e) {
    console.error('rename failed', e);
    return fail('Something went wrong, the title was not changed.', 500);
  }
  changed();
  return new Response(null, { status: 204 });
}
