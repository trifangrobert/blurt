import type { APIRequestContext } from '@playwright/test';
import type { Sound } from '../../src/lib/types.ts';
import { add, added, expect, test, unique } from '../people.ts';
import { RATE, samples, toneFile } from '../tone.ts';

const trim = (who: APIRequestContext, id: string, start: unknown, end: unknown) => who.post('/api/admin/trim', { data: { id, start, end } });
const body = async (who: APIRequestContext, url: string) => Buffer.from(await (await who.get(url)).body());
const page_ = async (who: APIRequestContext, s: Sound) => (await who.get(`/s/${s.slug}`)).text();
const now = (html: string, ext: string) => html.match(new RegExp(`/media/sounds/[^"\\\\]+?\\.${ext}`))![0];
function pitch(data: number[], at: number) {
  const p = data.slice(Math.round(at * RATE), Math.round((at + 0.1) * RATE));
  return p.filter((x, i) => i > 0 && p[i - 1] < 0 && x >= 0).length / 0.1;
}
// The pitch rises by 400 a second from 200, so it says which part is heard.
const rising = () => toneFile({ seconds: 4, from: 200, to: 1800 });

test('keeps the part, at the same link and in earlier messages', async ({ people }) => {
  const who = await people.uploader(), sound = await added(who, unique('Trim'), rising());
  const sent = (await who.get(`/s/${sound.slug}`, { headers: { 'User-Agent': 'Discordbot/2.0' } }));
  expect(await sent.text()).toContain(sound.mp4Url);
  expect((await trim(who, sound.id, 1, 3)).status()).toBe(204);
  const first = now(await page_(who, sound), 'm4a'), data = samples(await body(who, first));
  // A new address for Blurt itself, because browsers keep the old one for a year.
  expect(first).not.toBe(sound.m4aUrl);
  expect(Math.abs(data.length / RATE - 2)).toBeLessThan(0.1);
  expect(Math.abs(pitch(data, 0.2) - 700)).toBeLessThan(50);
  // What was sent before plays the part too, and the old picture is gone.
  expect((await body(who, sound.m4aUrl)).equals(await body(who, first))).toBe(true);
  expect(Math.abs(samples(await body(who, sound.mp4Url)).length / RATE - 2)).toBeLessThan(0.15);
  expect((await who.get(sound.imageUrl)).status()).toBe(404);

  // Again: counted from what is left, and every address follows.
  expect((await trim(who, sound.id, 1, 1.5)).status()).toBe(204);
  const second = now(await page_(who, sound), 'm4a'), less = await body(who, second);
  expect(Math.abs(samples(less).length / RATE - 0.5)).toBeLessThan(0.1);
  expect(Math.abs(pitch(samples(less), 0.2) - 1100)).toBeLessThan(60);
  for (const url of [sound.m4aUrl, first]) expect((await body(who, url)).equals(less)).toBe(true);

  // Renaming afterwards works from the part, and deleting leaves nothing.
  const title = unique('Trimmed');
  expect((await who.post('/api/admin/rename', { data: { id: sound.id, title } })).status()).toBe(204);
  const html = await page_(who, sound);
  expect(html).toContain(title);
  expect(now(html, 'm4a')).toBe(second);
  expect((await who.delete(`/api/admin/sounds/${sound.id}`)).status()).toBe(204);
  for (const url of [sound.m4aUrl, sound.mp4Url, first, second]) expect((await who.get(url)).status(), url).toBe(404);
});
test('only your own, and only a part that makes sense', async ({ people }) => {
  const who = await people.uploader(), sound = await added(who, unique('Mine'), rising()), admin = await people.admin();
  expect((await trim(await people.guest(), sound.id, 1, 2)).status()).toBe(401);
  expect((await trim(await people.signedIn(), sound.id, 1, 2)).status()).toBe(403);
  expect((await trim(await people.uploader(), sound.id, 1, 2)).status()).toBe(404);
  for (const [start, end] of [[null, null], ['1', '2'], [2, 1], [1, 1.1], [-1, 2], [0, 40], [1, null]]) expect((await trim(who, sound.id, start, end)).status(), `${start} ${end}`).toBe(400);
  expect((await trim(who, 'x', 1, 2)).status()).toBe(404);
  // Past the end: nothing is left, and nothing changes.
  expect((await trim(who, sound.id, 10, 12)).status()).toBe(422);
  expect(await page_(who, sound)).toContain(sound.m4aUrl);
  expect((await trim(admin, sound.id, 1, 2)).status()).toBe(204);
  // A sound that was cropped when it was added.
  const cropped = (await add(who, unique('Cropped'), rising(), { start: '1', end: '3' })).sound!;
  expect((await trim(who, cropped.id, 1, 2)).status()).toBe(204);
  expect(Math.abs(pitch(samples(await body(who, cropped.m4aUrl)), 0.2) - 1100)).toBeLessThan(60);
});
test('the settings of a sound: only for who may change it', async ({ page, people }) => {
  const who = await people.uploader(), mine = await added(who, unique('My own')), theirs = await added(await people.uploader(), unique('Not mine'));
  const gear = (s: Sound) => page.getByRole('link', { name: `Edit ${s.title}` }), edit = (s: Sound) => `/s/${s.slug}/edit`;
  const sees = async (own: boolean, other: boolean) => {
    for (const path of ['/', null]) for (const [s, yes] of [[mine, own], [theirs, other]] as const) {
      await page.goto(path ?? `/s/${s.slug}`);
      await expect(page.getByRole('heading', { name: s.title })).toBeVisible();
      await expect(gear(s)).toHaveCount(yes ? 1 : 0);
    }
  };
  const status = async (c: APIRequestContext, s: Sound) => (await c.get(edit(s), { maxRedirects: 0 })).status();
  await sees(false, false);
  const guest = await (await people.guest()).get(edit(mine), { maxRedirects: 0 });
  expect(guest.headers().location).toBe(`/signin?next=${encodeURIComponent(edit(mine))}`);
  await people.inBrowser(page, await people.signedIn());
  await sees(false, false);
  await people.inBrowser(page, who);
  await sees(true, false);
  expect([await status(who, mine), await status(who, theirs), await status(await people.signedIn(), mine)]).toEqual([200, 404, 404]);
  const admin = await people.admin();
  await people.inBrowser(page, admin);
  await sees(true, true);
  expect((await admin.get('/s/nothing/edit')).status()).toBe(404);
});
test('trim and then delete, from the main page', async ({ page, people }) => {
  const who = await people.uploader(), sound = await added(who, unique('From main'), rising());
  const save = page.getByRole('button', { name: 'Save' }), gone = page.getByText('What you cut is gone for good.');
  await people.inBrowser(page, who);
  await page.goto('/');
  await page.getByRole('link', { name: `Edit ${sound.title}` }).tap();
  await expect(page.getByText('Choose the part to keep')).toBeVisible();
  await expect(save).toBeDisabled();
  await page.getByRole('slider', { name: 'End' }).fill('3');
  await page.getByRole('slider', { name: 'Start' }).fill('1');
  await expect(gone).toBeVisible();
  // Everything is kept again, so there is nothing to save.
  await page.getByRole('button', { name: 'Reset' }).tap();
  await expect(gone).toHaveCount(0);
  await expect(save).toBeDisabled();
  await page.getByRole('slider', { name: 'End' }).fill('3');
  await page.getByRole('slider', { name: 'Start' }).fill('1');
  await page.getByRole('button', { name: 'Play preview' }).tap();
  await expect(page.getByRole('button', { name: 'Pause preview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play preview' })).toBeVisible();
  // A new title at the same time.
  const title = unique('Both');
  await page.getByLabel('Title').fill(title);
  await save.tap();
  await expect(page.getByText('Saved.')).toBeVisible({ timeout: 20_000 });
  // The editor now has what is left.
  await expect(page.getByText(/^Keeps 0:00\.0 – 0:02\.[01]$/)).toBeVisible();
  await expect(save).toBeDisabled();
  await page.getByRole('link', { name: 'Open' }).tap();
  await expect(page).toHaveURL(`/s/${sound.slug}`);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.locator('.time')).toHaveText('0:02');

  await page.getByRole('link', { name: `Edit ${title}` }).tap();
  const del = page.getByRole('button', { name: 'Delete this sound' });
  page.once('dialog', (d) => d.dismiss());
  await del.tap();
  expect((await who.get(`/s/${sound.slug}`)).status()).toBe(200);
  page.once('dialog', (d) => d.accept());
  await del.tap();
  await expect(page).toHaveURL('/');
  await expect(page.getByText(title)).toHaveCount(0);
  expect((await who.get(`/s/${sound.slug}`)).status()).toBe(404);
});
test('the page fits phones and computers', async ({ page, people }) => {
  const who = await people.uploader(), sound = await added(who, unique('Fits'), rising());
  await people.inBrowser(page, who);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/s/${sound.slug}/edit`);
    await expect(page.getByText('Choose the part to keep')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const [save, wave] = [await page.getByRole('button', { name: 'Save' }).boundingBox(), await page.locator('.crop-wave').boundingBox()];
    expect(save!.height).toBeLessThan(60);
    expect(save!.y).toBeGreaterThan(wave!.y + wave!.height);
  }
});
test('the gear is in the same place on every card', async ({ page, people }) => {
  const who = await people.uploader(), fans = await Promise.all(Array.from({ length: 10 }, () => people.signedIn()));
  const plain = await added(who, unique('No likes'));
  const one = await added(await people.uploader(), unique('One like'));
  expect((await who.put('/api/profile', { data: { name: unique('Me').slice(0, 30) } })).status()).toBe(204);
  const ten = await added(who, unique('Ten likes'));
  for (const [s, likes] of [[one, 1], [ten, 10]] as const) for (const fan of fans.slice(0, likes)) expect((await fan.put(`/api/likes/${s.id}`)).status()).toBe(204);
  // `one` has no author, so its numbers are in the same row as the gear.
  for (const s of [one, ten]) expect((await (await people.guest()).post('/api/count', { data: { id: s.id, kind: 'play' } })).status()).toBe(204);
  await people.inBrowser(page, await people.admin());
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator(`#sound-${one.id} .head .stats`)).toBeVisible();
    const fromEdge = [];
    for (const s of [plain, one, ten]) {
      const card = page.locator(`#sound-${s.id}`), gear = card.getByRole('link', { name: `Edit ${s.title}` });
      await expect(gear).toBeVisible();
      const [a, b] = [await card.boundingBox(), await gear.boundingBox()];
      fromEdge.push(Math.round(a!.x + a!.width - b!.x));
    }
    expect(new Set(fromEdge).size, `${width}: ${fromEdge}`).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
