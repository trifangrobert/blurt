import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { SOUND_ID } from '@/lib/likes';
import { MAX_TAGS } from '@/lib/limits';
import { cleanTags, tagSound } from '@/lib/tags';

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Replaces the sound's tags. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const tags = cleanTags(((await req.json().catch(() => null)) as { tags?: unknown } | null)?.tags), { id } = await params;
  if (!tags) return fail(`Choose at most ${MAX_TAGS} tags.`, 400);
  // Uploaders can tag only their own sounds. Someone else's looks like it does not exist.
  if (!SOUND_ID.test(id) || !(await tagSound(id, user.role === 'admin' ? null : user.id, tags))) return fail('Not found', 404);
  changed();
  return new Response(null, { status: 204 });
}
