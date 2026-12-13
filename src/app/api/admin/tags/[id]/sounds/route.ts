import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { SOUND_ID } from '@/lib/likes';
import { tagMany } from '@/lib/tags';

const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 2000 && v.every((id) => typeof id === 'string' && SOUND_ID.test(id));

/** Puts one tag on many sounds, or takes it off. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const { add, remove } = ((await req.json().catch(() => null)) ?? {}) as { add?: unknown; remove?: unknown };
  if (!ids(add) || !ids(remove)) return Response.json({ error: 'Choose sounds from the list.' }, { status: 400 });
  if (!(await tagMany((await params).id, add, remove))) return Response.json({ error: 'Not found' }, { status: 404 });
  changed();
  return new Response(null, { status: 204 });
}
