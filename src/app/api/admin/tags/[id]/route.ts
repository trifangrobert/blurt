import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { BAD_TAG_NAME, cleanTagName, deleteTag, renameTag } from '@/lib/tags';

type Context = { params: Promise<{ id: string }> };
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function PATCH(req: Request, { params }: Context) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const name = cleanTagName(((await req.json().catch(() => null)) as { name?: unknown } | null)?.name);
  if (!name) return fail(BAD_TAG_NAME, 400);
  const done = await renameTag((await params).id, name);
  if (done !== 'ok') return done === 'taken' ? fail('There is already a tag with that name.', 409) : fail('Not found', 404);
  changed();
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request, { params }: Context) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  if (!(await deleteTag((await params).id))) return fail('Not found', 404);
  changed();
  return new Response(null, { status: 204 });
}
