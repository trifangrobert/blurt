import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import type { Sound } from '../src/lib/types.ts';
import { ADMIN_SUB } from './site.ts';
import { toneFile } from './tone.ts';

export type Person = { sub: string; name: string; email: string; email_verified?: boolean; picture?: string };
export const ADMIN: Person = { sub: ADMIN_SUB, name: 'The Admin', email: 'admin@example.com' };
let made = 0;
/** Someone nobody has seen before, so tests do not get in each other's way. */
export function somebody(name = 'Somebody'): Person {
  const n = `${process.pid}${Date.now()}${made++}`;
  return { sub: `2${n}`, name: `${name} ${n}`, email: `${name.toLowerCase().replace(/\W/g, '')}${n}@example.com` };
}
/** What Google would send back for this person. */
export function codeFor(person: Person, google: URL, changed: object = {}) {
  const q = google.searchParams;
  return Buffer.from(JSON.stringify({ person: { email_verified: true, ...person }, challenge: q.get('code_challenge'), redirect: q.get('redirect_uri'), ...changed })).toString('base64url');
}
export async function begin(who: APIRequestContext, next = '/') {
  const res = await who.get(`/api/auth/google?next=${encodeURIComponent(next)}`, { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  return new URL(res.headers().location);
}
export const callback = (who: APIRequestContext, query: Record<string, string>) => who.get(`/api/auth/google/callback?${new URLSearchParams(query)}`, { maxRedirects: 0 });

export const JSON_TYPE = { 'Content-Type': 'application/json' };
export class People {
  private open: APIRequestContext[] = [];
  constructor(private make: (cookie?: string) => Promise<APIRequestContext>, readonly url: string) {}
  async guest(cookie?: string) { const c = await this.make(cookie); this.open.push(c); return c; }
  async signedIn(person: Person = somebody()) {
    const who = await this.guest(), google = await begin(who);
    const res = await callback(who, { code: codeFor(person, google), state: google.searchParams.get('state')! });
    expect(res.status()).toBe(302);
    return who;
  }
  admin() { return this.signedIn(ADMIN); }
  async asked(person = somebody()) {
    const who = await this.signedIn(person);
    expect((await who.post('/api/access')).status()).toBe(204);
    return who;
  }
  async decide(person: Person, status: 'uploader' | 'declined') {
    const admin = await this.admin();
    expect((await admin.patch(`/api/admin/users/${encodeURIComponent(`google:${person.sub}`)}`, { data: { status } })).status()).toBe(204);
  }
  async uploader(person = somebody()) { const who = await this.asked(person); await this.decide(person, 'uploader'); return who; }
  async declined(person = somebody()) { const who = await this.asked(person); await this.decide(person, 'declined'); return who; }
  /** The same sign-in, in the browser. */
  async inBrowser(page: Page, who: APIRequestContext) { await page.context().addCookies((await who.storageState()).cookies); }
  async end() { for (const c of this.open) await c.dispose(); }
}
export type Added = { status: number; sound?: Sound; error?: string };
export async function add(who: APIRequestContext, title: string, file: Buffer = toneFile({ seconds: 0.5, from: 440 }), more: Record<string, string> = {}): Promise<Added> {
  const res = await who.post('/api/admin/sounds', { multipart: { title, ...more, file: { name: 'sound.wav', mimeType: 'audio/wav', buffer: file } } });
  const last = JSON.parse((await res.text()).trim().split('\n').at(-1)!);
  await who.post('/api/admin/refresh');
  return { status: res.status(), ...last };
}
export async function added(...args: Parameters<typeof add>): Promise<Sound> {
  const { sound, error } = await add(...args);
  if (!sound) throw new Error(`not added: ${error}`);
  return sound;
}
/** Titles never clash between tests. */
export const unique = (title: string) => `${title} ${process.pid}${Date.now()}${made++}`;

export const test = base.extend<{ people: People }>({
  // Every test is its own visitor, so limits per address do not add up.
  extraHTTPHeaders: async ({}, use) => { await use({ 'x-real-ip': `10.${[0, 1, 2].map(() => Math.floor(Math.random() * 256)).join('.')}` }); },
  people: async ({ playwright, baseURL, extraHTTPHeaders }, use) => {
    const people = new People((cookie) => playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, ...extraHTTPHeaders, ...(cookie ? { Cookie: cookie } : {}) } }), baseURL!);
    await use(people);
    await people.end();
  },
});
export { expect };
