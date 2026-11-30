import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { SOUND_ID } from '@/lib/likes';
import { levelSound } from '@/lib/sounds';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** One older sound at a time, so it never takes too long. */
export async function POST(req: Request) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const { id } = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown };
  if (typeof id !== 'string' || !SOUND_ID.test(id)) return fail('Not found', 404);
  try {
    if (!(await levelSound(id))) return fail('Already done, or changed meanwhile.', 409);
  } catch (e) {
    console.error('evening out failed for', id, e);
    return fail('Something went wrong, the sound was not changed.', 500);
  }
  changed();
  return new Response(null, { status: 204 });
}
