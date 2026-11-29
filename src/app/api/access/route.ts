import { guard } from '@/lib/guard';
import { requestAccess } from '@/lib/users';

export async function POST(req: Request) {
  const user = await guard(req, 'member');
  if (user instanceof Response) return user;
  if (user.role === 'member' && !user.request && !(await requestAccess(user))) return Response.json({ error: 'Too many requests are waiting. Try again later.' }, { status: 429 });
  return new Response(null, { status: 204 });
}
