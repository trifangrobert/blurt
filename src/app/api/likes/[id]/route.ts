import { guard } from '@/lib/guard';
import { addLikes, likesChanged, removeLike, SOUND_ID } from '@/lib/likes';

type Context = { params: Promise<{ id: string }> };
const change = (save: (user: string, id: string) => Promise<unknown>) => async (req: Request, { params }: Context) => {
  const user = await guard(req, 'member');
  if (user instanceof Response) return user;
  const { id } = await params;
  if (!SOUND_ID.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });
  await save(user.id, id);
  likesChanged();
  return new Response(null, { status: 204 });
};
export const PUT = change((user, id) => addLikes(user, [id]));
export const DELETE = change(removeLike);
