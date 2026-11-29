import { beginLogin } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function GET() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId || !process.env.GITHUB_CLIENT_SECRET) return new Response('GitHub login is not configured', { status: 503 });
  const { state } = await beginLogin('github');
  const url = new URL('https://github.com/login/oauth/authorize');
  // No scopes: only the public profile is needed.
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: absolute('/api/auth/callback'), state }).toString();
  return Response.redirect(url);
}
