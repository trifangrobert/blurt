import { randomBytes } from 'node:crypto';
import { getSession } from '@/lib/auth';
import { absolute } from '@/lib/env';

export async function GET() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) return new Response('GitHub login is not configured', { status: 503 });
  const session = await getSession();
  session.state = randomBytes(24).toString('hex');
  await session.save();
  const url = new URL('https://github.com/login/oauth/authorize');
  // No scopes: only the public profile ID is needed.
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: absolute('/api/auth/callback'), state: session.state }).toString();
  return Response.redirect(url);
}
