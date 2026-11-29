import type { NextRequest } from 'next/server';
import { finishLogin, signIn } from '@/lib/auth';
import { absolute } from '@/lib/env';
import { safePicture } from '@/lib/roles';

export async function GET(req: NextRequest) {
  const login = await finishLogin('github', req.nextUrl.searchParams);
  if (!login) return new Response('Login expired, try again', { status: 400 });
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code: login.code, redirect_uri: absolute('/api/auth/callback') }),
  });
  const { access_token: token } = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token) return new Response('GitHub login failed', { status: 502 });
  const userRes = await fetch('https://api.github.com/user', { cache: 'no-store', headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'blurt' } });
  const user = (await userRes.json().catch(() => ({}))) as { id?: number; login?: string; name?: string; avatar_url?: string };
  if (!userRes.ok || typeof user.id !== 'number' || !user.login) return new Response('GitHub login failed', { status: 502 });
  // Numeric ID, because usernames can be renamed and reused.
  await signIn({ id: `github:${user.id}`, name: (user.name || user.login).slice(0, 80), contact: `${user.login} on GitHub`, picture: safePicture(user.avatar_url) });
  return Response.redirect(absolute('/upload'));
}
