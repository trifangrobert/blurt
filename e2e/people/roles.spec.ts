import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { APIRequestContext } from '@playwright/test';
import { add, added, ADMIN, expect, somebody, test, unique, type People } from '../people.ts';

const NOBODY = '00000000-0000-4000-8000-000000000000';
const ROLES = ['guest', 'member', 'waiting', 'declined', 'uploader', 'admin'] as const;
type Role = (typeof ROLES)[number];
const become: Record<Role, (p: People) => Promise<APIRequestContext>> = {
  guest: (p) => p.guest(), member: (p) => p.signedIn(), waiting: (p) => p.asked(), declined: (p) => p.declined(), uploader: (p) => p.uploader(), admin: (p) => p.admin(),
};
type Action = { route: string; method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; path: string; data?: unknown; multipart?: Record<string, string>; allowed: number; needs: 'member' | 'uploader' | 'admin' };
// Harmless on purpose: what is allowed gets as far as "not found", "not valid" or "nothing to do".
const ACTIONS: Action[] = [
  { route: 'access', method: 'POST', path: '/api/access', allowed: 204, needs: 'member' },
  { route: 'likes', method: 'POST', path: '/api/likes', data: { ids: [] }, allowed: 204, needs: 'member' },
  { route: 'likes', method: 'DELETE', path: '/api/likes', allowed: 204, needs: 'member' },
  { route: 'likes/[id]', method: 'PUT', path: `/api/likes/${NOBODY}`, allowed: 204, needs: 'member' },
  { route: 'likes/[id]', method: 'DELETE', path: `/api/likes/${NOBODY}`, allowed: 204, needs: 'member' },
  { route: 'profile', method: 'PUT', path: '/api/profile', data: { name: '!' }, allowed: 400, needs: 'uploader' },
  { route: 'admin/clips', method: 'POST', path: '/api/admin/clips', data: { video: 'not a video', start: 0, end: 30 }, allowed: 400, needs: 'uploader' },
  { route: 'admin/sounds', method: 'POST', path: '/api/admin/sounds', multipart: { title: 'No file' }, allowed: 400, needs: 'uploader' },
  { route: 'admin/sounds/[id]', method: 'DELETE', path: `/api/admin/sounds/${NOBODY}`, allowed: 404, needs: 'uploader' },
  { route: 'admin/refresh', method: 'POST', path: '/api/admin/refresh', allowed: 204, needs: 'uploader' },
  { route: 'admin/rename', method: 'POST', path: '/api/admin/rename', data: { id: NOBODY, title: 'New' }, allowed: 404, needs: 'uploader' },
  { route: 'admin/trim', method: 'POST', path: '/api/admin/trim', data: { id: NOBODY, start: 0, end: 1 }, allowed: 404, needs: 'uploader' },
  { route: 'admin/level', method: 'POST', path: '/api/admin/level', data: { id: NOBODY }, allowed: 409, needs: 'admin' },
  { route: 'admin/presets', method: 'POST', path: '/api/admin/presets', multipart: { key: 'not a sound' }, allowed: 400, needs: 'admin' },
  { route: 'admin/sounds/[id]/tags', method: 'PUT', path: `/api/admin/sounds/${NOBODY}/tags`, data: { tags: [] }, allowed: 404, needs: 'uploader' },
  { route: 'admin/tags', method: 'POST', path: '/api/admin/tags', multipart: { name: 'No picture' }, allowed: 400, needs: 'admin' },
  { route: 'admin/tags/[id]', method: 'PATCH', path: `/api/admin/tags/${NOBODY}`, data: { name: 'New' }, allowed: 404, needs: 'admin' },
  { route: 'admin/tags/[id]', method: 'DELETE', path: `/api/admin/tags/${NOBODY}`, allowed: 404, needs: 'admin' },
  { route: 'admin/tags/[id]/sounds', method: 'PATCH', path: `/api/admin/tags/${NOBODY}/sounds`, data: { add: [], remove: [] }, allowed: 404, needs: 'admin' },
  { route: 'admin/users/[id]', method: 'PATCH', path: '/api/admin/users/google:0', data: { status: 'uploader' }, allowed: 404, needs: 'admin' },
  { route: 'admin/users/[id]', method: 'DELETE', path: '/api/admin/users/google:0', allowed: 404, needs: 'admin' },
];
// These have no role: checked in the sign-in and main page tests.
const OPEN = ['auth/dev POST', 'auth/logout POST', 'count POST'];
const send = (who: APIRequestContext, a: Action, headers?: Record<string, string>) => who.fetch(a.path, { method: a.method, data: a.data, multipart: a.multipart, headers });
const expected = (a: Action, role: Role) => {
  if (role === 'guest') return 401;
  const rank = { member: 0, uploader: 1, admin: 2 }, has = role === 'admin' ? 2 : role === 'uploader' ? 1 : 0;
  return has >= rank[a.needs] ? a.allowed : 403;
};

test('every action that changes something is listed here', () => {
  const root = path.resolve(import.meta.dirname, '../../src/app/api'), found = new Set<string>();
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('route.ts')))
    for (const m of readFileSync(path.join(root, f), 'utf8').matchAll(/export (?:async function|function|const) (POST|PUT|PATCH|DELETE)\b/g)) found.add(`${path.dirname(f)} ${m[1]}`);
  expect([...found].sort()).toEqual([...new Set([...ACTIONS.map((a) => `${a.route} ${a.method}`), ...OPEN])].sort());
});

for (const role of ROLES) test(`what a ${role} may do`, async ({ people }) => {
  const who = await become[role](people), got: Record<string, number> = {}, want: Record<string, number> = {};
  for (const a of ACTIONS) {
    got[`${a.method} ${a.path}`] = (await send(who, a)).status();
    want[`${a.method} ${a.path}`] = expected(a, role);
  }
  expect(got).toEqual(want);
});

test('nothing can be changed from another site, even by the admin', async ({ people }) => {
  const admin = await people.admin();
  for (const origin of ['https://evil.example', 'null', `${people.url}.evil.example`, 'http://127.0.0.1:1']) for (const a of ACTIONS)
    expect((await send(admin, a, { Origin: origin })).status(), `${a.method} ${a.path} from ${origin}`).toBe(403);
  for (const p of ['/api/auth/logout', '/api/count']) expect((await admin.post(p, { headers: { Origin: 'https://evil.example' }, maxRedirects: 0 })).status()).toBe(403);
  expect((await admin.get('/admin', { maxRedirects: 0 })).status()).toBe(200);
});

const PAGES: Record<string, Record<Role, string>> = {
  '/admin': { guest: '/signin?next=%2Fadmin', member: '/upload', waiting: '/upload', declined: '/upload', uploader: '/upload', admin: 'shown' },
  '/admin/sounds': { guest: '/signin?next=%2Fadmin%2Fsounds', member: '/upload', waiting: '/upload', declined: '/upload', uploader: '/upload', admin: 'shown' },
  '/admin/tags': { guest: '/signin?next=%2Fadmin%2Ftags', member: '/upload', waiting: '/upload', declined: '/upload', uploader: '/upload', admin: 'shown' },
  '/profile': { guest: '/signin?next=%2Fprofile', member: '/profile/liked', waiting: '/profile/liked', declined: '/profile/liked', uploader: 'shown', admin: 'shown' },
  '/profile/liked': { guest: '/signin?next=%2Fprofile%2Fliked', member: 'shown', waiting: 'shown', declined: 'shown', uploader: 'shown', admin: 'shown' },
  '/profile/details': { guest: '/signin?next=%2Fprofile%2Fdetails', member: 'shown', waiting: 'shown', declined: 'shown', uploader: 'shown', admin: 'shown' },
};
for (const role of ROLES) test(`which pages a ${role} sees`, async ({ people }) => {
  const who = await become[role](people);
  for (const [page, want] of Object.entries(PAGES)) {
    const res = await who.get(page, { maxRedirects: 0 }), to = res.headers().location;
    expect(res.status() === 200 ? 'shown' : decodeURI(to.replace(people.url, '')), page).toBe(want[role]);
  }
  for (const open of ['/', '/pads', '/upload', '/privacy']) expect((await who.get(open)).status(), open).toBe(200);
  const upload = await (await who.get('/upload')).text();
  expect(upload.includes('name="file"'), 'upload form').toBe(role === 'uploader' || role === 'admin');
});

test('account names, emails and numbers stay private', async ({ people }) => {
  const person = somebody('Private Person'), who = await people.uploader(person), sound = await added(who, unique('Private sound'));
  const others = [await people.guest(), await people.signedIn(), await people.uploader()];
  for (const other of others) for (const page of ['/', '/pads', `/s/${sound.slug}`, '/upload', '/profile', '/profile/details', '/admin', '/admin/sounds']) {
    const html = await (await other.get(page)).text();
    for (const secret of [person.sub, person.email, person.name]) expect(html.includes(secret), `${page} shows ${secret}`).toBe(false);
  }
  expect(await (await (await people.admin()).get('/admin')).text()).toContain(person.email);
});

test('uploaders can change only their own sounds', async ({ people }) => {
  const owner = await people.uploader(), other = await people.uploader(), sound = await added(owner, unique('Mine'));
  const rename = (who: APIRequestContext, title: string) => who.post('/api/admin/rename', { data: { id: sound.id, title } });
  const title = async () => (await (await owner.get(`/s/${sound.slug}`)).text()).match(/<h2>(.*?)<\/h2>/)?.[1];
  expect((await rename(other, 'Stolen')).status()).toBe(404);
  expect((await other.delete(`/api/admin/sounds/${sound.id}`)).status()).toBe(404);
  expect(await title()).toBe(sound.title);
  expect((await rename(owner, 'Renamed by owner')).status()).toBe(204);
  expect(await title()).toBe('Renamed by owner');
  expect((await rename(await people.admin(), 'Renamed by admin')).status()).toBe(204);
  expect(await title()).toBe('Renamed by admin');
  expect((await owner.delete(`/api/admin/sounds/${sound.id}`)).status()).toBe(204);
  expect((await owner.get(`/s/${sound.slug}`)).status()).toBe(404);
  expect((await owner.get(sound.m4aUrl)).status()).toBe(404);
});

test('the admin can delete any sound', async ({ people }) => {
  const sound = await added(await people.uploader(), unique('Theirs')), admin = await people.admin();
  expect((await admin.delete(`/api/admin/sounds/${sound.id}`)).status()).toBe(204);
  expect((await admin.get(`/s/${sound.slug}`)).status()).toBe(404);
});

test('a role counts from the moment it changes, without signing in again', async ({ people }) => {
  const person = somebody(), who = await people.asked(person);
  const may = async () => (await who.post('/api/admin/refresh')).status();
  expect(await may()).toBe(403);
  await people.decide(person, 'uploader');
  expect(await may()).toBe(204);
  await people.decide(person, 'declined');
  expect(await may()).toBe(403);
  await people.decide(person, 'uploader');
  expect(await may()).toBe(204);
  expect((await (await people.admin()).delete(`/api/admin/users/google:${person.sub}`)).status()).toBe(204);
  expect(await may()).toBe(403);
});

test('asking again after being declined changes nothing', async ({ people }) => {
  const who = await people.declined();
  expect((await who.post('/api/access')).status()).toBe(204);
  expect((await who.post('/api/admin/refresh')).status()).toBe(403);
  expect(await (await who.get('/upload')).text()).toContain('You cannot add sounds with this account.');
});

test('nobody can be made admin, or approve themselves', async ({ people }) => {
  const person = somebody(), who = await people.uploader(person), admin = await people.admin(), id = `google:${person.sub}`;
  for (const status of ['admin', 'pending', '', null]) expect((await admin.patch(`/api/admin/users/${id}`, { data: { status } })).status()).toBe(400);
  expect((await who.patch(`/api/admin/users/${id}`, { data: { status: 'uploader' } })).status()).toBe(403);
  // The admin is not in the list of people, so they cannot be removed either.
  expect((await admin.delete(`/api/admin/users/google:${ADMIN.sub}`)).status()).toBe(404);
});

test('a person can be removed with or without their sounds', async ({ people }) => {
  const admin = await people.admin();
  for (const gone of [false, true]) {
    const person = somebody(), sound = await added(await people.uploader(person), unique('Removed'));
    expect((await admin.delete(`/api/admin/users/google:${person.sub}${gone ? '?sounds=delete' : ''}`)).status()).toBe(204);
    expect((await admin.get(`/s/${sound.slug}`)).status()).toBe(gone ? 404 : 200);
  }
});

test('twenty attempts a day, but not for the admin', async ({ people }) => {
  const who = await people.uploader(), admin = await people.admin(), junk = Buffer.from('not a sound');
  for (let i = 0; i < 20; i++) expect((await add(who, 'Junk', junk)).status).toBe(200);
  expect(await add(who, 'Junk', junk)).toMatchObject({ status: 429, error: 'You can add or rename 20 sounds a day. Try again tomorrow.' });
  for (let i = 0; i < 21; i++) expect((await add(admin, 'Junk', junk)).status).toBe(200);
});
