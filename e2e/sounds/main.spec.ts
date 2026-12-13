import type { APIRequestContext, Page } from '@playwright/test';
import type { Sound } from '../../src/lib/types.ts';
import { added, expect, somebody, test, unique } from '../people.ts';
import { toneFile } from '../tone.ts';

const card = (page: Page, s: Sound) => page.locator(`#sound-${s.id}`);
const heart = (page: Page, s: Sound) => card(page, s).getByRole('button', { name: new RegExp(`^Like ${s.title}`) });
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search sounds' });
const titles = (page: Page) => page.locator('.card h2').allTextContents();
const order = async (page: Page, ...sounds: Sound[]) => { const all = await titles(page); return sounds.map((s) => s.title).sort((a, b) => all.indexOf(a) - all.indexOf(b)); };
const count = (who: APIRequestContext, s: Sound, kind: string, ip: string) => who.post('/api/count', { data: { id: s.id, kind }, headers: { 'x-real-ip': ip } });

/** Stands in for the phone's share panel. */
async function sharePanel(page: Page, refuse = false) {
  await page.addInitScript((refuse) => {
    const w = window as unknown as { shares: { type?: string; name?: string; url?: string }[] };
    w.shares = [];
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => { w.shares.push({ type: d.files?.[0]?.type, name: d.files?.[0]?.name, url: d.url }); if (refuse) throw new DOMException('closed', 'AbortError'); } });
  }, refuse);
}
const shares = (page: Page) => page.evaluate(() => (window as unknown as { shares: { type?: string; url?: string }[] }).shares);

test('newest first, or most popular', async ({ page, people }) => {
  const admin = await people.admin(), first = await added(admin, unique('First')), second = await added(admin, unique('Second'));
  for (let i = 0; i < 3; i++) expect((await count(admin, first, 'share', `10.9.0.${i}`)).status()).toBe(204);
  await page.goto('/');
  expect(await order(page, first, second)).toEqual([second.title, first.title]);
  await page.getByLabel('Sort').selectOption('popular');
  expect(await order(page, first, second)).toEqual([first.title, second.title]);
});

test('a share or like counts as three plays', async ({ page, people }) => {
  const admin = await people.admin(), plays = await added(admin, unique('Plays')), liked = await added(admin, unique('Liked'));
  for (let i = 0; i < 2; i++) await count(admin, plays, 'play', `10.9.1.${i}`);
  expect((await (await people.signedIn()).put(`/api/likes/${liked.id}`)).status()).toBe(204);
  await page.goto('/');
  await page.getByLabel('Sort').selectOption('popular');
  expect(await order(page, plays, liked)).toEqual([liked.title, plays.title]);
  for (let i = 2; i < 4; i++) await count(admin, plays, 'play', `10.9.1.${i}`);
  await page.reload();
  await page.getByLabel('Sort').selectOption('popular');
  expect(await order(page, plays, liked)).toEqual([plays.title, liked.title]);
});

test('search ignores accents, case and word order', async ({ page, people }) => {
  const sound = await added(await people.admin(), unique('Șarpe Mușcător')), key = sound.title.split(' ').at(-1)!;
  await page.goto('/');
  for (const q of [sound.title, `muscator SARPE ${key}`, `${key} șarpe`]) {
    await search(page).fill(q);
    await expect(page.locator('.card h2')).toHaveText([sound.title]);
  }
  await search(page).fill('zzzz nothing');
  await expect(page.getByText('No sounds match.')).toBeVisible();
});

test.describe('playing', () => {
  test('one at a time, and to the end', async ({ page, people }) => {
    const admin = await people.admin(), a = await added(admin, unique('A'), toneFile({ seconds: 6, from: 300 })), b = await added(admin, unique('B'), toneFile({ seconds: 1, from: 500 }));
    await page.goto('/');
    const play = (s: Sound) => card(page, s).getByRole('button', { name: `Play ${s.title}` }), pause = (s: Sound) => card(page, s).getByRole('button', { name: `Pause ${s.title}` });
    await play(a).tap();
    await expect(pause(a)).toBeVisible();
    await play(b).tap();
    await expect(pause(b)).toBeVisible();
    await expect(play(a)).toBeVisible();
    await expect(play(b)).toBeVisible();
    await play(a).tap();
    await pause(a).tap();
    await expect(play(a)).toBeVisible();
  });

  test('counts once heard, not after a short tap or a pause', async ({ page, people }) => {
    const s = await added(await people.admin(), unique('Counted'), toneFile({ seconds: 8, from: 300 })), sent: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('/api/count')) sent.push(r.postDataJSON().kind); });
    await page.goto('/');
    const button = card(page, s).locator('.play');
    await button.tap();
    await page.waitForTimeout(300);
    await button.tap();
    await page.waitForTimeout(1200);
    expect(sent).toEqual([]);
    await button.tap();
    await expect(card(page, s).getByRole('img', { name: '1 play' })).toBeVisible();
    await button.tap();
    await button.tap();
    await page.waitForTimeout(1500);
    expect(sent).toEqual(['play']);
    await page.reload();
    await expect(card(page, s).getByRole('img', { name: '1 play' })).toBeVisible();
  });
});

test('counting refuses what is not valid, and too much from one address', async ({ people }) => {
  const who = await people.guest(), s = await added(await people.admin(), unique('Limit'));
  for (const data of [{}, { id: s.id }, { id: s.id, kind: 'x' }, { id: 'x', kind: 'play' }, { id: s.id, kind: '__proto__' }, [], null]) expect((await who.post('/api/count', { data: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } })).status()).toBe(400);
  const ip = `10.8.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`, all: number[] = [];
  for (let i = 0; i < 45; i++) all.push((await count(who, s, 'play', ip)).status());
  expect(all).toEqual([...Array(40).fill(204), ...Array(5).fill(429)]);
});

test.describe('likes', () => {
  test('a guest is asked to sign in, and the like is kept', async ({ page, people }) => {
    const s = await added(await people.admin(), unique('Wanted'));
    await page.goto('/');
    await heart(page, s).tap();
    await expect(page.getByText('Sign in to like sounds')).toBeVisible();
    await page.getByRole('button', { name: 'Not now' }).tap();
    await expect(page.getByText('Sign in to like sounds')).toBeHidden();
    await expect(heart(page, s)).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Liked', exact: true }).tap();
    await expect(page.getByText('Sign in to like sounds')).toBeVisible();
    await page.keyboard.press('Escape');
    await heart(page, s).tap();
    // Signs in on the way to Google.
    const who = await people.signedIn();
    await page.route('**/api/auth/google?*', async (route) => { await people.inBrowser(page, who); await route.fulfill({ status: 302, headers: { location: `${people.url}/` } }); });
    await page.getByRole('link', { name: 'Sign in with Google' }).tap();
    await expect(heart(page, s)).toHaveAttribute('aria-pressed', 'true');
    await expect(heart(page, s)).toHaveAccessibleName(`Like ${s.title}, 1 like`);
  });

  test('like, only liked, unlike', async ({ page, people }) => {
    const admin = await people.admin(), s = await added(admin, unique('Liked')), other = await added(admin, unique('Other')), who = await people.signedIn();
    await people.inBrowser(page, who);
    await page.goto('/');
    await heart(page, s).tap();
    await expect(heart(page, s)).toHaveAccessibleName(`Like ${s.title}, 1 like`);
    await page.getByRole('button', { name: 'Liked', exact: true }).tap();
    await expect(page.locator('.card h2')).toHaveText([s.title]);
    await page.goto('/profile/liked');
    await expect(page.locator('.card h2')).toHaveText([s.title]);
    await heart(page, s).tap();
    await expect(heart(page, s)).toHaveAttribute('aria-pressed', 'false');
    await page.goto('/');
    await expect(heart(page, s)).toHaveAccessibleName(`Like ${s.title}`);
    await expect(card(page, other)).toBeVisible();
  });

  test('liking twice counts once, and everyone sees only the total', async ({ people, page }) => {
    const s = await added(await people.admin(), unique('Twice')), person = somebody('Fan'), fan = await people.signedIn(person), second = await people.signedIn();
    for (const who of [fan, fan, second]) expect((await who.put(`/api/likes/${s.id}`)).status()).toBe(204);
    await page.goto('/');
    await expect(heart(page, s)).toHaveAccessibleName(`Like ${s.title}, 2 likes`);
    expect(await page.content()).not.toContain(person.sub);
    expect((await second.delete('/api/likes')).status()).toBe(204);
    await page.reload();
    await expect(heart(page, s)).toHaveAccessibleName(`Like ${s.title}, 1 like`);
  });

  test('a like that cannot be saved is taken back', async ({ page, people }) => {
    const s = await added(await people.admin(), unique('Fails'));
    await people.inBrowser(page, await people.signedIn());
    await page.goto('/');
    await page.route('**/api/likes/*', (route) => route.abort());
    await heart(page, s).tap();
    await expect(page.getByText('Could not save your like. Try again.')).toBeVisible();
    await expect(heart(page, s)).toHaveAttribute('aria-pressed', 'false');
  });

  test('old hearts from this device are kept, damaged ones do not matter', async ({ page, people }) => {
    const s = await added(await people.admin(), unique('Old heart'));
    await people.inBrowser(page, await people.signedIn());
    await page.addInitScript((id) => { if (!sessionStorage.getItem('done')) { sessionStorage.setItem('done', '1'); localStorage.setItem('blurt.favorites', JSON.stringify([id, 'damaged', 5])); } }, s.id);
    await page.goto('/');
    await expect(heart(page, s)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('blurt.favorites'))).toBeNull();
  });

  test('delete all likes', async ({ page, people }) => {
    const s = await added(await people.admin(), unique('All')), who = await people.signedIn();
    await who.put(`/api/likes/${s.id}`);
    await people.inBrowser(page, who);
    await page.goto('/profile/details');
    page.once('dialog', (d) => { expect(d.message()).toContain('(1)'); d.accept(); });
    await page.getByRole('button', { name: 'Delete all' }).tap();
    await expect(page.getByText('Deleted.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delete all' })).toBeDisabled();
    await page.goto('/profile/liked');
    await expect(page.getByText('Tap the heart on a sound to keep it here.')).toBeVisible();
  });
});

test('show only one person', async ({ page, people }) => {
  const who = await people.uploader(), name = `DJ ${unique('').trim().slice(-9)}`, theirs = await added(who, unique('Theirs')), other = await added(await people.admin(), unique('Not theirs'));
  expect((await who.put('/api/profile', { data: { name } })).status()).toBe(204);
  await page.goto('/');
  await card(page, theirs).getByRole('button', { name: `Added by ${name}, show only their sounds` }).tap();
  await expect(page.locator('.card h2')).toHaveText([theirs.title]);
  await page.getByRole('button', { name: `Show everyone, not only ${name}` }).tap();
  await expect(card(page, other)).toBeVisible();
});

test.describe('sharing', () => {
  test.describe('on an iPhone', () => {
    test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    test('the sound itself, without any text', async ({ page, people }) => {
      const s = await added(await people.admin(), unique('Shared')), counted: string[] = [];
      page.on('request', (r) => { if (r.url().endsWith('/api/count')) counted.push(r.url()); });
      await sharePanel(page);
      await page.goto('/');
      await card(page, s).scrollIntoViewIfNeeded();
      for (const app of ['WhatsApp', 'Messenger']) {
        await expect(async () => {
          await card(page, s).getByRole('button', { name: `Share to ${app}` }).tap();
          await expect(card(page, s).getByText(`Now choose ${app}.`)).toBeVisible({ timeout: 500 });
        }).toPass();
      }
      const all = await shares(page);
      expect(all.length).toBeGreaterThanOrEqual(2);
      for (const x of all) { expect(x.type).toMatch(/^audio\//); expect(x.url).toBeUndefined(); }
      // Both within ten seconds: one share.
      await expect(card(page, s).getByRole('img', { name: '1 share' })).toBeVisible();
      expect(counted).toHaveLength(1);
    });
    test('iMessage gets the link', async ({ page, people }) => {
      const s = await added(await people.admin(), unique('Link'));
      await sharePanel(page);
      await page.goto('/');
      await card(page, s).getByRole('button', { name: 'Share to iMessage' }).tap();
      await expect.poll(() => shares(page)).toEqual([{ url: `${people.url}/s/${s.slug}` }]);
    });
    test('Discord gets the link', async ({ page, people }) => {
      const s = await added(await people.admin(), unique('Discord'));
      await sharePanel(page);
      await page.goto('/');
      await card(page, s).getByRole('button', { name: 'Share to Discord' }).tap();
      await expect(card(page, s).getByText('Now choose Discord.')).toBeVisible();
      await expect.poll(() => shares(page)).toEqual([{ url: `${people.url}/s/${s.slug}` }]);
    });
    test('closing the panel is not a share', async ({ page, people }) => {
      const s = await added(await people.admin(), unique('Closed')), sent: string[] = [];
      page.on('request', (r) => { if (r.url().endsWith('/api/count')) sent.push(r.url()); });
      await sharePanel(page, true);
      await page.goto('/');
      await card(page, s).getByRole('button', { name: 'Share to iMessage' }).tap();
      await expect.poll(async () => (await shares(page)).length).toBe(1);
      await page.waitForTimeout(300);
      expect(sent).toEqual([]);
    });
  });

  test.describe('on a computer', () => {
    test.use({ isMobile: false, hasTouch: false, viewport: { width: 1200, height: 800 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' });
    test('Discord: the link is copied', async ({ page, people, context, baseURL }) => {
      const s = await added(await people.admin(), unique('Pasted'));
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
      await page.goto('/');
      await card(page, s).getByRole('button', { name: 'Share to Discord' }).click();
      await expect(card(page, s).getByText('Link copied. Paste it into Discord.')).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${people.url}/s/${s.slug}`);
      await expect(card(page, s).getByRole('img', { name: '1 share' })).toBeVisible();
    });
  });

  test('save and copy on the sound page', async ({ page, people, context, baseURL }) => {
    const s = await added(await people.admin(), unique('Saved'));
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
    await page.goto(`/s/${s.slug}`);
    for (const [name, ext] of [['Save audio', 'm4a'], ['Save video', 'mp4']]) {
      const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).tap()]);
      expect(file.suggestedFilename()).toMatch(new RegExp(`^saved-.*\\.${ext}$`));
    }
    await page.getByRole('button', { name: 'Copy link' }).tap();
    await expect(page.getByText('Link copied.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${people.url}/s/${s.slug}`);
  });
});

test('what chat apps see in a link', async ({ people }) => {
  const who = await people.guest(), s = await added(await people.admin(), unique('Preview & "quotes"'));
  const html = await (await who.get(`/s/${s.slug}`, { headers: { 'User-Agent': 'WhatsApp/2.0' } })).text(), head = html.slice(0, html.indexOf('</head>'));
  const meta = (p: string) => head.match(new RegExp(`<meta property="${p}" content="([^"]*)"`))?.[1];
  expect(meta('og:title')).toBe(s.title.replace('&', '&amp;').replaceAll('"', '&quot;'));
  expect(meta('og:audio')).toBe(people.url + s.m4aUrl);
  expect(meta('og:image')).toBe(people.url + s.imageUrl);
  // It would win over the audio and play muted.
  expect(html).not.toContain('og:video');
});
test('Discord sees a video, which it plays in the chat', async ({ people }) => {
  const who = await people.guest(), s = await added(await people.admin(), unique('For Discord'));
  const html = await (await who.get(`/s/${s.slug}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)' } })).text();
  const meta = (p: string) => html.match(new RegExp(`<meta (?:property|name)="${p}" content="([^"]*)"`))?.[1];
  expect(meta('og:title')).toBe(s.title);
  expect(meta('og:url')).toBe(`${people.url}/s/${s.slug}`);
  expect(meta('og:image')).toBe(people.url + s.imageUrl);
  expect(meta('og:video')).toBe(people.url + s.mp4Url);
  expect(meta('og:video:type')).toBe('video/mp4');
  expect(html).not.toContain('og:audio');
  // Anyone may fetch it, and it says what it is.
  const video = await who.get(s.mp4Url);
  expect([video.status(), video.headers()['content-type']]).toEqual([200, 'video/mp4']);
});

test('a link to nothing', async ({ page }) => {
  expect((await page.goto('/s/nothing-here'))!.status()).toBe(404);
});

test('safety headers', async ({ people }) => {
  const h = (await (await people.guest()).get('/')).headers();
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['x-powered-by']).toBeUndefined();
});

for (const width of [320, 390, 900]) test(`nothing is cut off at ${width}`, async ({ page, people }) => {
  await added(await people.admin(), unique('A very long title that does not fit on one line'));
  await page.setViewportSize({ width, height: 800 });
  for (const role of ['guest', 'member', 'admin'] as const) {
    if (role !== 'guest') await people.inBrowser(page, role === 'admin' ? await people.admin() : await people.signedIn());
    for (const p of ['/', '/upload']) {
      await page.goto(p);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${p} as ${role}`).toBe(width);
    }
  }
});
