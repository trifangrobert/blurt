import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getIronSession, type SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';
import { onVercel, siteUrl } from './env';
import { adminIds, DEV_ID, isCurrentAccount, requestFor, roleFor, type Account, type Role, type UploadRequest } from './roles';
import { safeNext } from './next';
import { statusOf } from './users';

type Session = { account: Account; login: { state: string; verifier: string; next: string } };
export type User = Account & { role: Role; request: UploadRequest };

function options(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return {
    password, cookieName: 'blurt_session', ttl: 60 * 60 * 24 * 14,
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: siteUrl().startsWith('https://'), path: '/' },
  };
}
export const getSession = async () => getIronSession<Session>(await cookies(), options());

// Local testing only: can never be enabled on Vercel.
export const devLoginEnabled = () => !onVercel() && (process.env.DEV_ADMIN_PASSWORD ?? '').length >= 12;
const digest = (s: string) => createHash('sha256').update(s).digest();
export const devPasswordOk = (given: string) => devLoginEnabled() && timingSafeEqual(digest(given), digest(process.env.DEV_ADMIN_PASSWORD!));

/** Starts a sign-in: remembers a one-time state and PKCE verifier in the sealed cookie. */
export async function beginLogin(next: unknown) {
  const session = await getSession();
  const state = randomBytes(24).toString('hex'), verifier = randomBytes(48).toString('base64url');
  session.login = { state, verifier, next: safeNext(next) };
  await session.save();
  return { state, challenge: createHash('sha256').update(verifier).digest('base64url') };
}
/** Checks the return from the provider. Null means it was not started here. */
export async function finishLogin(params: URLSearchParams) {
  const session = await getSession();
  const login = session.login, code = params.get('code'), state = params.get('state');
  session.destroy();
  if (!login || !code || !state || state !== login.state) return null;
  return { code, verifier: login.verifier, next: safeNext(login.next) };
}
export async function signIn(account: Account) {
  const session = await getSession();
  session.account = account;
  await session.save();
}
export const signInDev = () => signIn({ id: DEV_ID, name: 'local admin', contact: '', picture: null });

/** The signed-in person, with their role looked up again on every call. */
export async function currentUser(): Promise<User | null> {
  const account = (await getSession()).account;
  if (!isCurrentAccount(account?.id)) return null;
  const role = (status: Parameters<typeof roleFor>[3]) => roleFor(account.id, adminIds(process.env.ADMIN_GOOGLE_ID), devLoginEnabled(), status);
  const before = role(null);
  if (!before) return null;
  if (before === 'admin') return { ...account, role: 'admin', request: null };
  const status = await statusOf(account.id), now = role(status)!;
  return { ...account, role: now, request: requestFor(now, status) };
}
/** Blocks cross-site writes, in addition to the SameSite cookie. */
export const sameOrigin = (req: Request) => req.headers.get('origin') === new URL(siteUrl()).origin;
