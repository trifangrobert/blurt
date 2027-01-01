import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test, unique } from '../people.ts';
import { RATE, samples, toneFile } from '../tone.ts';

// One at a time, and limited per day together with YouTube, so not next to those checks.
test.describe.configure({ mode: 'serial', timeout: 60_000 });

const link = (page: Page) => page.getByLabel('Paste a YouTube, TikTok or Instagram link');
function pitch(data: number[], at: number) {
  const p = data.slice(Math.round(at * RATE), Math.round((at + 0.1) * RATE));
  return p.filter((x, i) => i > 0 && p[i - 1] < 0 && x >= 0).length / 0.1;
}
const POST = '7725882316635098300', post = (who: APIRequestContext, tiktok: unknown) => who.post('/api/admin/clips', { data: { tiktok } });
test('a TikTok is taken whole, from a full or a short link', async ({ people }) => {
  const who = await people.admin();
  for (const t of [POST, 'vm/ZMabc123', 't/ZTabc123', 'vm/ZMphotos', 'vm/ZMtwice']) {
    const res = await post(who, t), data = samples(await res.body());
    expect(res.headers()['content-type']).toBe('audio/mp4');
    expect(Math.abs(data.length / RATE - 4)).toBeLessThan(0.2);
    expect(Math.abs(pitch(data, 1) - 600)).toBeLessThan(20);
  }
});
test('almost 5 minutes still fit, and it says why others do not', async ({ people }) => {
  const who = await people.admin(), long = await post(who, POST.replace(/00$/, '05'));
  expect(long.status()).toBe(200);
  expect((await long.body()).length).toBeLessThan(4 * 1024 * 1024);
  for (const [end, status, error] of [['01', 422, 'That TikTok is private, removed or not available.'], ['02', 422, 'That TikTok is too long. They can be at most 5 minutes.'], ['03', 422, 'That TikTok has no sound.'], ['04', 502, 'Could not get the sound from that link. Try another one, or upload a file.']] as const) {
    const res = await post(who, POST.replace(/00$/, end));
    expect([res.status(), (await res.json()).error], end).toEqual([status, error]);
  }
  for (const code of ['ZMnowhere', 'ZMaway', 'ZMlive']) expect((await (await post(who, `vm/${code}`)).json()).error, code).toBe('That link does not lead to a TikTok video.');
  expect((await (await post(who, 'vm/ZMrefused')).json()).error).toBe('TikTok is not allowing this right now. Try again later, or upload a file.');
  for (const bad of ['--exec=ls', 'https://vm.tiktok.com/ZMabc123', 'vm/../x', 'xx/ZMabc123', '', null, 5]) expect((await post(who, bad)).status(), String(bad)).toBe(400);
});
test('paste a TikTok link, get its sound and add it', async ({ page, people }) => {
  const title = unique('From TikTok'), asked: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !/^(blob|data):/.test(r.url())) asked.push(r.url()); });
  await people.inBrowser(page, await people.admin());
  await page.goto('/upload');
  await link(page).fill('Look at this https://vm.tiktok.com/ZMabc123/');
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.getByText('Trim your clip')).toBeInViewport({ timeout: 15_000 });
  await expect(page.getByText('Sound of the TikTok')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the link' }).tap();
  await expect(page.locator('.crop')).toHaveCount(0);
  await link(page).fill('https://www.tiktok.com/@some.one/video/7725882316635098301?lang=en');
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.getByText('That TikTok is private, removed or not available.')).toBeVisible({ timeout: 15_000 });
  await link(page).fill(`https://www.tiktok.com/@some.one/video/${POST}`);
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.getByText('Trim your clip')).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Add sound' }).tap();
  await expect(page.getByRole('status').getByRole('link')).toHaveText(`Open ${title}`, { timeout: 30_000 });
  // The person's browser never contacts TikTok or YouTube.
  expect(asked).toEqual([]);
});
const REEL = 'DhQ66vM0000', reel = (who: APIRequestContext, instagram: unknown) => who.post('/api/admin/clips', { data: { instagram } });
test('a reel is taken whole, and it says why others are not', async ({ people }) => {
  const who = await people.admin(), res = await reel(who, REEL), sound = await res.body(), data = samples(sound);
  expect(res.headers()['content-type']).toBe('audio/mp4');
  expect(Math.abs(data.length / RATE - 4)).toBeLessThan(0.2);
  expect(Math.abs(pitch(data, 1) - 600)).toBeLessThan(20);
  // Almost 5 minutes, at a lower quality so it still fits.
  const long = await reel(who, REEL.replace(/00$/, '05'));
  expect(long.status()).toBe(200);
  const seconds = samples(await long.body()).length / RATE;
  expect(Math.abs(seconds - 290)).toBeLessThan(0.5);
  expect((await long.body()).length).toBeLessThan(4 * 1024 * 1024);
  const hidden = 'Instagram only shows that to people who are signed in, or it was removed. You can upload a file instead.';
  for (const [end, status, error] of [['01', 422, hidden], ['06', 422, hidden], ['02', 422, 'That reel is too long. They can be at most 5 minutes.'], ['08', 422, 'That reel is too long. They can be at most 5 minutes.'], ['03', 422, 'That reel has no sound.'], ['07', 422, 'Instagram is not allowing this right now. Try again later, or upload a file.'], ['09', 422, 'That post has no video.'], ['04', 502, 'Could not get the sound from that link. Try another one, or upload a file.']] as const) {
    const res = await reel(who, REEL.replace(/00$/, end));
    expect([res.status(), (await res.json()).error], end).toEqual([status, error]);
  }
  for (const bad of ['--exec=ls', 'https://www.instagram.com/reel/DhQ66vM0000/', '../../etc', 'short', 'x'.repeat(39), '', null, 5]) expect((await reel(who, bad)).status(), String(bad)).toBe(400);
});
test('paste a link to a reel and get its sound', async ({ page, people }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !/^(blob|data):/.test(r.url())) asked.push(r.url()); });
  await people.inBrowser(page, await people.admin());
  await page.goto('/upload');
  await link(page).fill(`https://www.instagram.com/reel/${REEL}/?evlk=abc==`);
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.getByText('Trim your clip')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Sound of the reel')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the link' }).tap();
  await expect(page.locator('.crop')).toHaveCount(0);
  expect(asked).toEqual([]);
});
test('the picked file is named, until something else takes its place', async ({ page, people }) => {
  await people.inBrowser(page, await people.admin());
  await page.goto('/upload');
  await expect(page.getByText('Upload a file')).toBeVisible();
  await page.locator('[type=file]').setInputFiles({ name: 'my tone.wav', mimeType: 'audio/wav', buffer: toneFile({ seconds: 2, from: 440 }) });
  await expect(page.locator('.pick b')).toHaveText('my tone.wav');
  await link(page).fill(`https://www.tiktok.com/@some.one/video/${POST}`);
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.locator('.pick b')).toHaveText('Upload a file');
  await expect(page.getByText('Sound of the TikTok')).toBeVisible({ timeout: 15_000 });
});
