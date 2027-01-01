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
test('trim from the profile', async ({ page, people }) => {
  const who = await people.uploader(), sound = await added(who, unique('From profile'), rising());
  await people.inBrowser(page, who);
  await page.goto('/profile');
  const edit = page.getByRole('button', { name: `Edit ${sound.title}` }), start = page.getByRole('button', { name: 'Trim the sound' }), save = page.getByRole('button', { name: 'Save' });
  await edit.tap();
  await start.tap();
  await expect(page.getByText('Choose the part to keep')).toBeVisible();
  // Nothing chosen: nothing is changed.
  await save.tap();
  await expect(edit).toBeVisible();
  expect(await page_(who, sound)).toContain(sound.m4aUrl);

  await edit.tap();
  await start.tap();
  await page.getByRole('slider', { name: 'End' }).fill('3');
  await page.getByRole('slider', { name: 'Start' }).fill('1');
  await expect(page.getByText('What you cut is gone for good.')).toBeVisible();
  await page.getByRole('button', { name: 'Play preview' }).tap();
  await expect(page.getByRole('button', { name: 'Pause preview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play preview' })).toBeVisible();
  await save.tap();
  await expect(page.getByText('Trimmed.')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: sound.title }).tap();
  await expect(page.locator('.time')).toHaveText('0:02');

  // Cancelling forgets the part.
  await page.goto('/profile');
  await edit.tap();
  await start.tap();
  await page.getByRole('slider', { name: 'Start' }).fill('1');
  await page.getByRole('button', { name: 'Cancel' }).tap();
  await edit.tap();
  await expect(start).toBeVisible();
  await expect(page.getByText('What you cut is gone for good.')).toHaveCount(0);
});
