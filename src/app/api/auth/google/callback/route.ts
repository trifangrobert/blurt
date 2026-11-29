import type { NextRequest } from 'next/server';
import { finishLogin, signIn } from '@/lib/auth';
import { absolute } from '@/lib/env';
import { safePicture } from '@/lib/roles';

export async function GET(req: NextRequest) {
  // They pressed Cancel at Google.
  if (req.nextUrl.searchParams.get('error') === 'access_denied') return Response.redirect(absolute('/signin'));
  const login = await finishLogin(req.nextUrl.searchParams);
  if (!login) return new Response('Login expired, try again', { status: 400 });
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', cache: 'no-store', headers: { Accept: 'application/json' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? '', client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '', code: login.code,
      code_verifier: login.verifier, grant_type: 'authorization_code', redirect_uri: absolute('/api/auth/google/callback'),
    }),
  });
  const { access_token: token } = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token) return new Response('Google login failed', { status: 502 });
  const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
  const user = (await userRes.json().catch(() => ({}))) as { sub?: string; name?: string; email?: string; email_verified?: boolean; picture?: string };
  if (!userRes.ok || typeof user.sub !== 'string' || !user.sub) return new Response('Google login failed', { status: 502 });
  // The admin recognizes people by this email, because anyone can pick any name.
  if (!user.email || user.email_verified !== true) return new Response('That Google account has no verified email', { status: 403 });
  await signIn({ id: `google:${user.sub}`, name: (user.name || user.email).slice(0, 80), contact: user.email.slice(0, 200), picture: safePicture(user.picture) });
  return Response.redirect(absolute(login.next));
}
