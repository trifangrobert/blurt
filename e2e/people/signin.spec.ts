import { sealData } from 'iron-session';
import { added, ADMIN, begin, callback, codeFor, expect, somebody, test, unique } from '../people.ts';
import { SECRET } from '../site.ts';

const COOKIE = 'blurt_session';
const isSignedIn = async (who: import('@playwright/test').APIRequestContext) => (await who.post('/api/likes', { data: { ids: [] } })).status() === 204;

test('sign in and out in the browser', async ({ page, people }) => {
  const person = somebody('Alice');
  let asked: URL | undefined;
  // Google's page is skipped: straight back, as if the person had chosen their account.
  await page.route('**/api/auth/google?*', async (route) => {
    const res = await route.fetch({ maxRedirects: 0 });
    asked = new URL(res.headers().location);
    const back = new URL(asked.searchParams.get('redirect_uri')!);
    back.search = new URLSearchParams({ code: codeFor(person, asked), state: asked.searchParams.get('state')! }).toString();
    await route.fulfill({ status: 302, headers: { ...res.headers(), location: back.href } });
  });
  await page.goto('/profile/details');
  await expect(page).toHaveURL('/signin?next=%2Fprofile%2Fdetails');
  await page.getByRole('link', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/profile/details');
  await expect(page.getByText(person.email)).toBeVisible();
  expect(asked!.origin + asked!.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
  expect(Object.fromEntries(asked!.searchParams)).toMatchObject({ client_id: 'e2e-client', response_type: 'code', scope: 'openid email profile', code_challenge_method: 'S256', redirect_uri: `${people.url}/api/auth/google/callback` });
  const cookie = (await page.context().cookies()).find((c) => c.name === COOKIE)!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
  // Two weeks, both for the browser and inside the sealed part.
  const days = (ms: number) => (ms - Date.now()) / 86_400_000;
  expect(Math.abs(days(cookie.expires * 1000) - 14)).toBeLessThan(0.1);
  expect(Math.abs(days(Number(decodeURIComponent(cookie.value).split('*')[5])) - 14)).toBeLessThan(0.1);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === COOKIE && c.value)).toBe(false);
});

test('pressing Cancel at Google goes back', async ({ people }) => {
  const who = await people.guest();
  await begin(who);
  const res = await callback(who, { error: 'access_denied' });
  expect(res.headers().location).toBe(`${people.url}/signin`);
  expect(await isSignedIn(who)).toBe(false);
});

test('a sign-in that was not started here is refused', async ({ people }) => {
  const person = somebody(), victim = await people.guest(), attacker = await people.guest();
  const google = await begin(attacker), query = { code: codeFor(person, google), state: google.searchParams.get('state')! };
  // Someone else's finished link, with and without an own sign-in running.
  expect((await callback(victim, query)).status()).toBe(400);
  await begin(victim);
  expect((await callback(victim, query)).status()).toBe(400);
  expect(await isSignedIn(victim)).toBe(false);
  for (const wrong of [{ code: query.code }, { state: query.state }, {}, { code: query.code, state: '' }] as Record<string, string>[]) {
    const who = await people.guest();
    await begin(who);
    expect((await callback(who, wrong)).status()).toBe(400);
    expect(await isSignedIn(who)).toBe(false);
  }
});

test('a sign-in link works once', async ({ people }) => {
  const who = await people.guest(), google = await begin(who), query = { code: codeFor(somebody(), google), state: google.searchParams.get('state')! };
  expect((await callback(who, query)).status()).toBe(302);
  expect((await callback(who, query)).status()).toBe(400);
});

test('each sign-in has its own state and challenge, and needs the matching one', async ({ people }) => {
  const who = await people.guest(), one = await begin(who), two = await begin(who);
  for (const k of ['state', 'code_challenge']) expect(one.searchParams.get(k)).not.toBe(two.searchParams.get(k));
  const res = await callback(who, { code: codeFor(somebody(), two, { challenge: one.searchParams.get('code_challenge') }), state: two.searchParams.get('state')! });
  expect(res.status()).toBe(502);
  expect(await isSignedIn(who)).toBe(false);
});

test('a Google account needs a verified email', async ({ people }) => {
  for (const changed of [{ email_verified: false }, { email_verified: 'true' as unknown as boolean }, { email: '' }, { sub: '' }]) {
    const who = await people.guest(), google = await begin(who);
    const res = await callback(who, { code: codeFor({ ...somebody(), ...changed }, google), state: google.searchParams.get('state')! });
    expect([403, 502]).toContain(res.status());
    expect(await isSignedIn(who)).toBe(false);
  }
});

test('the admin is recognized by account number only', async ({ people }) => {
  for (const sub of [`${ADMIN.sub}0`, `0${ADMIN.sub}`, ` ${ADMIN.sub}`, `${ADMIN.sub} `]) {
    const who = await people.signedIn({ ...ADMIN, sub });
    expect((await who.get('/admin', { maxRedirects: 0 })).status(), sub).not.toBe(200);
  }
});

test('after signing in, only to a page on this site', async ({ people }) => {
  for (const [next, to] of [['/pads', '/pads'], ['https://evil.example', '/'], ['//evil.example', '/'], ['/\\evil.example', '/'], ['/api/auth/logout', '/'], ['javascript:alert(1)', '/']]) {
    const who = await people.guest(), google = await begin(who, next);
    const res = await callback(who, { code: codeFor(somebody(), google), state: google.searchParams.get('state')! });
    expect(res.headers().location, next).toBe(people.url + to);
  }
});

test.describe('a session cookie', () => {
  const sealed = (id: string, password = SECRET) => sealData({ account: { id, name: 'X', contact: '', picture: null } }, { password, ttl: 60 * 60 * 24 * 14 });
  test('made with the secret works, so the next checks mean something', async ({ people }) => {
    expect(await isSignedIn(await people.guest(`${COOKIE}=${await sealed('google:5')}`))).toBe(true);
  });
  test('that is changed, made up or sealed with another secret is ignored', async ({ people }) => {
    const good = await sealed('google:5'), middle = Math.floor(good.length / 2);
    const changed = good.slice(0, middle) + (good[middle] === 'A' ? 'B' : 'A') + good.slice(middle + 1);
    for (const value of [changed, 'nonsense', '', await sealed(`google:${ADMIN.sub}`, 'another-secret-that-is-also-long-enough')]) {
      const who = await people.guest(`${COOKIE}=${value}`);
      expect((await who.get('/')).status()).toBe(200);
      expect(await isSignedIn(who)).toBe(false);
    }
  });
  test('is not accepted after it ended', async ({ people }) => {
    const now = Date.now;
    const at = async (days: number) => { Date.now = () => now() - days * 86_400_000; try { return await sealed('google:5'); } finally { Date.now = now; } };
    expect(await isSignedIn(await people.guest(`${COOKIE}=${await at(13)}`))).toBe(true);
    expect(await isSignedIn(await people.guest(`${COOKIE}=${await at(15)}`))).toBe(false);
  });
  test('from a sign-in that is no longer offered is ignored', async ({ people }) => {
    for (const id of ['github:5', 'dev:local', ADMIN.sub]) expect(await isSignedIn(await people.guest(`${COOKIE}=${await sealed(id)}`)), id).toBe(false);
  });
});

test('the local test password is off when it is not set', async ({ people }) => {
  const who = await people.guest();
  expect((await who.post('/api/auth/dev', { form: { password: '' } })).status()).toBe(404);
  expect(await (await who.get('/signin')).text()).not.toContain('Local test password');
});

test('only pictures from Google are shown to the admin', async ({ people }) => {
  const good = { ...somebody(), picture: 'https://lh3.googleusercontent.com/a/good' }, bad = { ...somebody(), picture: 'https://evil.example/track.png' };
  await people.asked(good);
  await people.asked(bad);
  const html = await (await (await people.admin()).get('/admin')).text();
  expect(html).toContain(good.picture);
  expect(html).toContain(bad.email);
  expect(html).not.toContain(bad.picture);
});

test('names cannot add anything to the page', async ({ people, page }) => {
  const evil = { ...somebody(), name: '<img src=x onerror="window.hacked=1">' };
  const title = unique('<script>window.hacked=1</script>');
  await people.asked(evil);
  const admin = await people.admin(), sound = await added(admin, title);
  await people.inBrowser(page, admin);
  for (const p of ['/admin', '/admin/sounds', '/', `/s/${sound.slug}`]) {
    await page.goto(p);
    await expect(page.locator('main')).toBeVisible();
    expect(await page.evaluate(() => 'hacked' in window), p).toBe(false);
  }
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});
