import type { NextRequest } from 'next/server';
import { beginLogin } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) return new Response('Google login is not configured', { status: 503 });
  const { state, challenge } = await beginLogin(req.nextUrl.searchParams.get('next'));
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId, redirect_uri: absolute('/api/auth/google/callback'), response_type: 'code', scope: 'openid email profile',
    state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
  }).toString();
  return Response.redirect(url);
}
