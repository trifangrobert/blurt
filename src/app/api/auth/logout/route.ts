import { getSession, sameOrigin } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Forbidden', { status: 403 });
  (await getSession()).destroy();
  return Response.redirect(absolute('/upload'), 303);
}
