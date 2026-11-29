import { currentUser, sameOrigin } from '@/lib/auth';
import { changed } from '@/lib/catalog';

// Uploads stream their progress, and a cache cannot be refreshed from inside a
// response that has already started, so the admin page calls this afterwards.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (!(await currentUser())) return Response.json({ error: 'Sign in first' }, { status: 401 });
  changed();
  return new Response(null, { status: 204 });
}
