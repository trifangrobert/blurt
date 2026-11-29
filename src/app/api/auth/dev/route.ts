import { devLoginEnabled, devPasswordOk, sameOrigin, signInDev } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function POST(req: Request) {
  if (!devLoginEnabled()) return new Response('Not found', { status: 404 });
  if (!sameOrigin(req)) return new Response('Forbidden', { status: 403 });
  const given = (await req.formData()).get('password');
  if (typeof given !== 'string' || !devPasswordOk(given)) {
    await new Promise((r) => setTimeout(r, 1000));
    return new Response('Wrong password', { status: 401 });
  }
  await signInDev();
  return Response.redirect(absolute('/upload'), 303);
}
