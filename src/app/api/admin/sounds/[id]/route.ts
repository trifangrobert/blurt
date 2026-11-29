import { guard } from '@/lib/guard';
import { deleteSound } from '@/lib/sounds';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const { id } = await params;
  // Uploaders can delete only their own sounds. Someone else's looks like it does not exist.
  const owner = user.role === 'admin' ? null : user.id;
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await deleteSound(id, owner))) return Response.json({ error: 'Not found' }, { status: 404 });
  return new Response(null, { status: 204 });
}
