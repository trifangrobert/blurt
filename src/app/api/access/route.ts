import { guard } from '@/lib/guard';
import { requestAccess } from '@/lib/users';

export async function POST(req: Request) {
  const user = await guard(req, 'signed-in');
  if (user instanceof Response) return user;
  if (user.role === 'none' && !(await requestAccess(user))) return Response.json({ error: 'Too many requests are waiting. Try again later.' }, { status: 429 });
  return new Response(null, { status: 204 });
}
