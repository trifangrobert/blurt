import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test, unique } from '../people.ts';
import { SECRET } from '../site.ts';
import { sign } from '../../src/fetcher/sign.ts';
import { RATE, samples, toneFile } from '../tone.ts';

// One at a time and limited per day, for everyone together.
test.describe.configure({ mode: 'serial' });

const GOOD = 'aqz-KE-bpKQ';
const ask = (who: APIRequestContext, video: unknown, end: unknown = 30, start: unknown = Math.max(0, Number(end) - 30)) => who.post('/api/admin/clips', { data: { video, start, end } });
function pitch(data: number[], at: number) {
  const p = data.slice(Math.round(at * RATE), Math.round((at + 0.1) * RATE));
  return p.filter((x, i) => i > 0 && p[i - 1] < 0 && x >= 0).length / 0.1;
}
/** YouTube's player, without YouTube. `window.at` is where the video is. */
async function player(page: Page, { error = false, length = 600 } = {}) {
  await page.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: `
    window.at = 0;
    window.YT = { Player: class { constructor(el, o) { window.options = o; el.textContent = 'player'; if (${error}) setTimeout(() => o.events.onError({ data: 150 })); } getCurrentTime() { return window.at; } getDuration() { return ${length}; } getPlayerState() { return window.at ? 1 : 5; } pauseVideo() { window.paused = true; } destroy() {} } };
    window.onYouTubeIframeAPIReady();` }));
}
const move = (page: Page, at: number) => page.evaluate((to) => { (window as unknown as { at: number }).at = to; }, at);
const link = (page: Page) => page.getByLabel('Paste a YouTube, TikTok or Instagram link'), typed = (page: Page) => page.getByLabel('Type the time where');
const clip = (page: Page) => page.getByRole('button', { name: /^Clip the/ });
async function open(page: Page, who: Promise<APIRequestContext>, people: { inBrowser: (p: Page, w: APIRequestContext) => Promise<void> }) {
  await people.inBrowser(page, await who);
  await page.goto('/upload');
}

test('gives the 30 seconds before the moment', async ({ people }) => {
  const res = await ask(await people.admin(), GOOD, 60);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('audio/mp4');
  const data = samples(await res.body());
  expect(Math.abs(data.length / RATE - 30)).toBeLessThan(0.1);
  // It starts 30 seconds before, at 30: 200 + 30 × 20.
  expect(Math.abs(pitch(data, 0.1) - 800)).toBeLessThan(40);
});
test('at the start, near the end and past it', async ({ people }) => {
  const who = await people.admin();
  expect(Math.abs(pitch(samples(await (await ask(who, GOOD, 2)).body()), 0.2) - 205)).toBeLessThan(25);
  expect(Math.abs(samples(await (await ask(who, GOOD, 110)).body()).length / RATE - 20)).toBeLessThan(0.2);
  expect((await ask(who, 'moved------')).status()).toBe(200);
  const past = await ask(who, GOOD, 200);
  expect([past.status(), (await past.json()).error]).toEqual([422, 'The video ends before that.']);
});
test('says why it did not work', async ({ people }) => {
  const who = await people.admin(), BLOCKED = 'YouTube is not allowing this right now. Try again later, or upload a file.';
  for (const [id, status, error] of [['blocked----', 422, BLOCKED], ['forbidden--', 422, BLOCKED], ['private----', 422, 'That video is private or not available.'], ['adults-----', 422, 'YouTube only shows that video to signed-in adults.'],
    ['live-------', 422, 'Live videos do not work. Choose one that has ended.'], ['broken-----', 502, 'Could not get the sound from that link. Try another one, or upload a file.'], ['sentaway---', 502, 'Could not get the sound from that link. Try another one, or upload a file.'], ['elsewhere--', 502, 'Could not get the sound from that link. Try another one, or upload a file.']] as const) {
    const res = await ask(who, id);
    expect([res.status(), (await res.json()).error], id).toEqual([status, error]);
  }
  for (const [id, at] of [['--exec=ls', 30], [`https://youtu.be/${GOOD}`, 30], [GOOD, 0], [GOOD, -1], [GOOD, '5'], [GOOD, 1e9], [null, 30]]) expect((await ask(who, id, at)).status()).toBe(400);
  for (const [start, end] of [[0, 122], [-1, 20], [20, 10], ['0', 20], [null, 20]]) expect((await ask(who, GOOD, end, start)).status()).toBe(400);
});
test('waits when YouTube asks to, and does one at a time', async ({ people }) => {
  const who = await people.admin(), began = Date.now(), slow = ask(who, 'waits------');
  await new Promise((r) => setTimeout(r, 700));
  expect((await ask(who, GOOD)).status()).toBe(409);
  expect((await slow).status()).toBe(200);
  expect(Date.now() - began).toBeGreaterThan(1400);
});

test('paste a link, clip the last 30 seconds, trim and add', async ({ page, people }) => {
  const title = unique('From YouTube'), range = page.locator('.range');
  await player(page);
  await open(page, people.admin(), people);
  await link(page).fill(`https://youtu.be/${GOOD}?t=40`);
  await expect(page.locator('.video')).toHaveText('player');
  expect(await page.evaluate(() => { const o = (window as unknown as { options: { videoId: string; host: string; playerVars: { start: number } } }).options; return [o.videoId, o.host, o.playerVars.start]; })).toEqual([GOOD, 'https://www.youtube-nocookie.com', 40]);
  await expect(page.getByRole('button', { name: 'Play the video, then clip it' })).toBeDisabled();
  await move(page, 11.4);
  await expect(clip(page)).toHaveText('Clip the first 12 seconds');
  await expect(range).toHaveText('0:00 – 0:12');
  await move(page, 59.8);
  await expect(clip(page)).toHaveText('Clip the last 30 seconds');
  await expect(range).toHaveText('0:30 – 1:00');
  await clip(page).tap();
  await expect(page.getByText('Trim your clip')).toBeInViewport({ timeout: 15_000 });
  await expect(page.getByText('Clip 0:30 – 1:00')).toBeInViewport();
  await expect(page.locator('.video')).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { paused: boolean }).paused)).toBe(true);
  // The whole clip fits, so nothing has to be trimmed.
  await expect(page.getByText('Keep up to 30 seconds')).toHaveCount(0);

  // Back to the video, where it was.
  await page.getByRole('button', { name: 'Pick another moment' }).tap();
  await expect(page.locator('.crop')).toHaveCount(0);
  await expect(range).toHaveText('0:30 – 1:00');
  await move(page, 70);
  await expect(range).toHaveText('0:40 – 1:10');
  await clip(page).tap();
  await expect(page.getByText('Clip 0:40 – 1:10')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('slider', { name: 'End' }).fill('12');
  await page.getByRole('slider', { name: 'Start' }).fill('10');
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Add sound' }).tap();
  const opened = page.getByRole('status').getByRole('link');
  await expect(opened).toHaveText(`Open ${title}`, { timeout: 30_000 });
  await expect(link(page)).toHaveValue('');
  const who = await people.guest(), html = await (await who.get((await opened.getAttribute('href'))!)).text();
  const data = samples(Buffer.from(await (await who.get(html.match(/\/media\/sounds\/[^"\\]+?\.m4a/)![0])).body()));
  expect(Math.abs(data.length / RATE - 2)).toBeLessThan(0.1);
  // 10 seconds into what starts at 40: 200 + 50 × 20.
  expect(Math.abs(pitch(data, 0.1) - 1200)).toBeLessThan(40);
});
test('a short video is taken whole, without playing it', async ({ page, people }) => {
  // The pretend video is 100 seconds long.
  await player(page, { length: 100 });
  await open(page, people.admin(), people);
  await link(page).fill(`https://youtu.be/${GOOD}`);
  await expect(page.locator('.range')).toHaveText('0:00 – 1:40');
  await page.getByRole('button', { name: 'Get the whole sound' }).tap();
  await expect(page.getByText('Trim your clip')).toBeInViewport({ timeout: 15_000 });
  await expect(page.getByText('Whole sound, 1:40')).toBeVisible();
  await expect(page.getByText('This file is 1:40.0 long. Keep up to 30 seconds.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the video' }).tap();
  await expect(page.getByRole('button', { name: 'Get the whole sound' })).toBeEnabled();
});
test('a Short does not say how long it is before it plays', async ({ page, people }) => {
  await player(page, { length: 0 });
  await open(page, people.admin(), people);
  await link(page).fill(`https://www.youtube.com/shorts/${GOOD}?feature=share`);
  await expect(page.locator('.range')).toHaveText('Up to 2:00');
  await page.getByRole('button', { name: 'Get the sound' }).tap();
  await expect(page.getByText('Trim your clip')).toBeInViewport({ timeout: 15_000 });
  await expect(page.getByText('Sound of the Short')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the video' }).tap();
  // The same from a link that does not say it is a Short.
  await link(page).fill(`https://youtu.be/${GOOD}?t=1`);
  await expect(page.getByRole('button', { name: 'Play the video, then clip it' })).toBeDisabled();
  await move(page, 9.5);
  await expect(clip(page)).toHaveText('Clip the first 10 seconds');
});
test('type the time when the video does not play here', async ({ page, people }) => {
  await player(page, { error: true });
  await open(page, people.admin(), people);
  await link(page).fill(`youtube.com/shorts/${GOOD}`);
  await expect(page.getByRole('button', { name: 'Type a time, then clip it' })).toBeDisabled();
  await typed(page).fill('1:99');
  await expect(page.getByRole('button', { name: 'Type a time, then clip it' })).toBeDisabled();
  await typed(page).fill('1:30');
  await expect(page.locator('.range')).toHaveText('1:00 – 1:30');
  await typed(page).press('Enter');
  await expect(page.getByText('Trim your clip')).toBeVisible({ timeout: 15_000 });
  // Another file takes its place, and the link is back.
  await page.locator('[type=file]').setInputFiles({ name: 'tone.wav', mimeType: 'audio/wav', buffer: toneFile({ seconds: 2, from: 440 }) });
  await expect(page.getByText('Choose the part to keep')).toBeVisible();
  await link(page).fill('https://vimeo.com/1');
  await expect(page.getByText('That is not a link to a YouTube video, a TikTok or a reel.')).toBeVisible();
});
test('a problem is shown, and Cancel stops waiting', async ({ page, people }) => {
  await player(page);
  await open(page, people.admin(), people);
  await link(page).fill('https://youtu.be/private----');
  await expect(page.locator('.video')).toHaveText('player');
  await move(page, 50);
  await clip(page).tap();
  await expect(page.getByText('That video is private or not available.')).toBeVisible();
  let go = () => {};
  const held = new Promise<void>((r) => { go = r; });
  await page.route('**/api/admin/clips', async (r) => { await held; await r.abort().catch(() => {}); });
  await clip(page).tap();
  await expect(page.getByText('Getting your clip…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add sound' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).tap();
  await expect(link(page)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Add sound' })).toBeEnabled();
  go();
});

test('the fetcher only listens to the site', async () => {
  const body = JSON.stringify({ video: 'private----', start: 0, end: 30 }), good = sign(SECRET, body);
  const knock = async (headers: Record<string, string>, b = body, path = '/clip', method = 'POST') => (await fetch(`http://127.0.0.1:3098${path}`, { method, headers, body: method === 'GET' ? undefined : b })).status;
  expect(await knock({})).toBe(401);
  expect(await knock(sign('another secret that is long enough to use', body))).toBe(401);
  expect(await knock(good, body.replace('30', '31'))).toBe(401);
  expect(await knock(sign(SECRET, body, Date.now() - 120_000))).toBe(401);
  expect(await knock(sign(SECRET, 'x'.repeat(2000)), 'x'.repeat(2000))).toBe(401);
  expect(await knock(good, body, '/')).toBe(404);
  expect(await knock({}, body, '/clip', 'GET')).toBe(404);
  const bad = JSON.stringify({ video: '--exec=ls..', start: 0, end: 30 });
  expect(await knock(sign(SECRET, bad.replace('--exec=ls..', '--exec')), bad.replace('--exec=ls..', '--exec'))).toBe(400);
  expect(await knock(good)).toBe(422);
  // The same one again.
  expect(await knock(good)).toBe(401);
});

test('a new version is tried before it takes over', async () => {
  const check = (ytdlp: string) => new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn(process.execPath, ['src/fetcher/check.ts'], { env: { PATH: process.env.PATH, FETCHER_PORT: '3096', YT_DLP: ytdlp, FFMPEG: createRequire(import.meta.url)('ffmpeg-static'), NODE_OPTIONS: `--import ${pathToFileURL(path.resolve('e2e/google.mjs'))}` } as unknown as NodeJS.ProcessEnv });
    let out = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => resolve({ code, out }));
  });
  const good = await check(path.resolve('e2e/yt-dlp.mjs'));
  expect(good.out).toContain('It works');
  expect(good.code).toBe(0);
  const bad = await check('false');
  expect(bad.out).toContain('It could not get a sound from YouTube: 500');
  expect(bad.code).toBe(1);
});

// Last: it uses up the day.
test('10 a day each, and 30 together', async ({ people }) => {
  const one = await people.uploader(), statuses: number[] = [];
  for (let i = 0; i < 11; i++) statuses.push((await ask(one, 'private----')).status());
  expect(statuses).toEqual([...Array(10).fill(422), 429]);
  const admin = await people.admin();
  let last = 0;
  for (let i = 0; i < 31 && last !== 429; i++) last = (await ask(admin, 'private----')).status();
  expect(last).toBe(429);
  const res = await ask(await people.uploader(), GOOD);
  expect((await res.json()).error).toBe('Blurt has used up its sounds from links for today. Try again tomorrow, or upload a file.');
});
