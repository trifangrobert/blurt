import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';

// Uploads stream their progress, and a cache cannot be refreshed from inside a
// response that has already started, so the admin page calls this afterwards.
export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  changed();
  return new Response(null, { status: 204 });
}
