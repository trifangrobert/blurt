import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { deleteSoundsOf } from '@/lib/sounds';
import { removePerson, setStatus } from '@/lib/users';

type Context = { params: Promise<{ id: string }> };
const personId = async (c: Context) => decodeURIComponent((await c.params).id);
const missing = () => Response.json({ error: 'Not found' }, { status: 404 });

export async function PATCH(req: Request, context: Context) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const { status } = (await req.json().catch(() => ({}))) as { status?: unknown };
  if (status !== 'uploader' && status !== 'declined') return Response.json({ error: 'Unknown status' }, { status: 400 });
  return (await setStatus(await personId(context), status)) ? new Response(null, { status: 204 }) : missing();
}
export async function DELETE(req: Request, context: Context) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const id = await personId(context);
  // Remove the person first, so nothing new can be added meanwhile.
  if (!(await removePerson(id))) return missing();
  if (new URL(req.url).searchParams.get('sounds') === 'delete') await deleteSoundsOf(id);
  changed(); // Their public name is gone too.
  return new Response(null, { status: 204 });
}
