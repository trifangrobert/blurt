import { timingSafeEqual, createHash } from 'node:crypto';
import { getIronSession, type SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';
import { onVercel, siteUrl } from './env';

type Session = { githubId: string; login: string; dev: boolean; state: string };

function options(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return {
    password, cookieName: 'blurt_session', ttl: 60 * 60 * 24 * 14,
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https://'), path: '/' },
  };
}
export const getSession = async () => getIronSession<Session>(await cookies(), options());

// Numeric GitHub IDs, because usernames can be renamed and reused.
const allowed = () => new Set([process.env.ADMIN_GITHUB_ID, ...(process.env.UPLOADER_GITHUB_IDS ?? '').split(',')].map((s) => s?.trim()).filter(Boolean) as string[]);
export const isAllowed = (githubId: string) => allowed().has(githubId);

// Local testing only: can never be enabled on Vercel.
export const devLoginEnabled = () => !onVercel() && (process.env.DEV_ADMIN_PASSWORD ?? '').length >= 12;
const digest = (s: string) => createHash('sha256').update(s).digest();
export const devPasswordOk = (given: string) => devLoginEnabled() && timingSafeEqual(digest(given), digest(process.env.DEV_ADMIN_PASSWORD!));

/** The signed-in uploader, re-checked against the allowlist on every call. */
export async function currentUser(): Promise<{ name: string } | null> {
  const s = await getSession();
  if (s.dev && devLoginEnabled()) return { name: 'local admin' };
  if (s.githubId && isAllowed(s.githubId)) return { name: s.login ?? s.githubId };
  return null;
}
/** Blocks cross-site writes, in addition to the SameSite cookie. */
export const sameOrigin = (req: Request) => req.headers.get('origin') === new URL(siteUrl()).origin;
