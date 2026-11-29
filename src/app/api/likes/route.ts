import { guard } from '@/lib/guard';
import { addLikes, likesChanged, removeAllLikes, SOUND_ID } from '@/lib/likes';

/** Adds several at once: hearts saved on this device before signing in. */
export async function POST(req: Request) {
  const user = await guard(req, 'member');
  if (user instanceof Response) return user;
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: unknown };
  if (!Array.isArray(ids)) return Response.json({ error: 'Bad request' }, { status: 400 });
  // Old or damaged entries must not block the rest.
  const good = [...new Set(ids.slice(0, 500).filter((id): id is string => typeof id === 'string' && SOUND_ID.test(id)))];
  if (good.length) { await addLikes(user.id, good); likesChanged(); }
  return new Response(null, { status: 204 });
}
export async function DELETE(req: Request) {
  const user = await guard(req, 'member');
  if (user instanceof Response) return user;
  await removeAllLikes(user.id);
  likesChanged();
  return new Response(null, { status: 204 });
}
