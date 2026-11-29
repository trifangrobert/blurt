import type { NextRequest } from 'next/server';
import { getSession, isAllowed } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function GET(req: NextRequest) {
  const session = await getSession();
  const code = req.nextUrl.searchParams.get('code'), state = req.nextUrl.searchParams.get('state');
  const expected = session.state;
  session.destroy();
  if (!code || !state || !expected || state !== expected) return new Response('Login expired, try again', { status: 400 });
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: absolute('/api/auth/callback') }),
  });
  const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string };
  if (!accessToken) return new Response('GitHub login failed', { status: 502 });
  const userRes = await fetch('https://api.github.com/user', { cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'blurt' } });
  if (!userRes.ok) return new Response('GitHub login failed', { status: 502 });
  const user = (await userRes.json()) as { id: number; login: string };
  if (!isAllowed(String(user.id))) return new Response('This GitHub account is not allowed to upload', { status: 403 });
  const fresh = await getSession();
  fresh.githubId = String(user.id);
  fresh.login = user.login;
  await fresh.save();
  return Response.redirect(absolute('/admin'));
}
