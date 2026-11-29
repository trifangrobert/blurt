import { currentUser, sameOrigin } from '@/lib/auth';
import { deleteSound } from '@/lib/sounds';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (!(await currentUser())) return Response.json({ error: 'Sign in first' }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await deleteSound(id))) return Response.json({ error: 'Not found' }, { status: 404 });
  return new Response(null, { status: 204 });
}
