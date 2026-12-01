import { closeSync, openSync, writeFileSync, writeSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { add, added, expect, test, unique } from '../people.ts';
import { converted, level, RATE, samples, tone, toneFile } from '../tone.ts';
import { wav } from '../../src/lib/wav.ts';

const file = async (who: APIRequestContext, url: string) => Buffer.from(await (await who.get(url)).body());
const listed = async (who: APIRequestContext, title: string) => (await (await who.get('/')).text()).includes(title);
function pitch(data: number[], at: number) {
  const p = data.slice(Math.round(at * RATE), Math.round((at + 0.1) * RATE));
  return p.filter((x, i) => i > 0 && p[i - 1] < 0 && x >= 0).length / 0.1;
}

test.describe('formats', () => {
  const source = () => toneFile({ seconds: 1, from: 440 });
  const FORMATS: Record<string, () => Buffer> = {
    WAV: source,
    MP3: () => converted(source(), '-f', 'mp3'),
    M4A: () => converted(source(), '-c:a', 'aac', '-f', 'ipod'),
    OGG: () => converted(source(), '-c:a', 'libvorbis', '-f', 'ogg'),
    Opus: () => converted(source(), '-c:a', 'libopus', '-f', 'ogg'),
    'MP4 video': () => converted(source(), '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=1', '-c:v', 'libx264', '-c:a', 'aac', '-f', 'mp4'),
    'MOV video': () => converted(source(), '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=1', '-c:v', 'libx264', '-c:a', 'aac', '-f', 'mov'),
  };
  for (const [name, make] of Object.entries(FORMATS)) test(name, async ({ people }) => {
    const who = await people.admin(), sound = await added(who, unique(name), make());
    expect(Math.abs(sound.durationMs - 1000)).toBeLessThan(120);
    for (const [url, type] of [[sound.m4aUrl, 'audio/mp4'], [sound.mp4Url, 'video/mp4'], [sound.imageUrl, 'image/jpeg']]) expect((await who.get(url)).headers()['content-type']).toBe(type);
    expect(Math.abs(pitch(samples(await file(who, sound.m4aUrl)), 0.4) - 440)).toBeLessThan(15);
    expect(await listed(who, sound.title)).toBe(true);
  });
});

test.describe('refused', () => {
  const READ = 'That file could not be read. Use MP3, M4A, WAV, OGG, MP4 or MOV.';
  const FILES: Record<string, [() => Buffer, string]> = {
    'text': [() => Buffer.from('hello '.repeat(100)), READ],
    'a page': [() => Buffer.from('<html><script>1</script></html>'), READ],
    'a picture': [() => Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), READ],
    // These can make a converter open other files or addresses.
    'a playlist': [() => Buffer.from('#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:1,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n'), READ],
    'a list of files': [() => Buffer.from("ffconcat version 1.0\nfile '/etc/passwd'\n"), READ],
    'a video without sound': [() => converted(toneFile({ seconds: 1, from: 440 }), '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=1', '-map', '1:v', '-c:v', 'libx264', '-f', 'mp4'), READ],
    'a cut off sound': [() => toneFile({ seconds: 1, from: 440 }).subarray(0, 20), READ],
    'too short': [() => toneFile({ seconds: 0.05, from: 440 }), 'That sound is empty or too short.'],
    'too long': [() => Buffer.from(wav([tone({ seconds: 31, from: 440 }, 8000)], 8000)), 'Sounds can be at most 30 seconds.'],
  };
  for (const [name, [make, error]] of Object.entries(FILES)) test(name, async ({ people }) => {
    const who = await people.admin(), title = unique('Refused');
    expect((await add(who, title, make())).error).toBe(error);
    expect(await listed(who, title)).toBe(false);
  });
  test('a playlist of a real sound on the server', async ({ people }, info) => {
    const real = info.outputPath('real.mp3');
    writeFileSync(real, converted(toneFile({ seconds: 2, from: 440 }), '-f', 'mp3'));
    const list = Buffer.from(`#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:2,\n${real}\n#EXT-X-ENDLIST\n`);
    expect((await add(await people.admin(), unique('Playlist'), list)).error).toBe(READ);
  });
  test('over 4 MB on the server', async ({ people }) => {
    const who = await people.admin();
    expect((await add(who, unique('Big'), Buffer.alloc(4 * 1024 * 1024 + 1))).status).toBe(413);
    expect((await add(who, unique('Huge'), Buffer.alloc(6 * 1024 * 1024))).status).toBe(413);
    expect((await add(who, unique('Empty'), Buffer.alloc(0))).status).toBe(413);
  });
  test('titles and crops that are not valid', async ({ people }) => {
    const who = await people.admin();
    for (const title of ['', '   ', 'x'.repeat(81)]) expect((await add(who, title)).status).toBe(400);
    for (const crop of [{ start: '0' }, { start: 'x', end: '1' }, { start: '1', end: '0' }, { start: '-1', end: '1' }, { start: '0', end: '0.1' }, { start: '0', end: '40' }] as Record<string, string>[])
      expect((await add(who, unique('Crop'), undefined, crop)).status, JSON.stringify(crop)).toBe(400);
  });
});

test('cropping keeps the chosen part', async ({ people }) => {
  const who = await people.admin(), sound = await added(who, unique('Cropped'), toneFile({ seconds: 4, from: 200, to: 1800 }), { start: '2', end: '3' });
  expect(Math.abs(sound.durationMs - 1000)).toBeLessThan(30);
  // The pitch rises by 400 a second, so it says which part this is.
  expect(Math.abs(pitch(samples(await file(who, sound.m4aUrl)), 0.45) - 1200)).toBeLessThan(60);
});

test('a long file can be cropped on the server', async ({ people }) => {
  const long = Buffer.from(wav([tone({ seconds: 60, from: 440 }, 8000)], 8000));
  expect((await added(await people.admin(), unique('Long'), long, { start: '40', end: '45' })).durationMs).toBe(5000);
});

test('quiet and loud sounds end up equally loud', async ({ people }) => {
  const who = await people.admin();
  for (const volume of [0.1, 0.3, 0.9]) {
    const sound = await added(who, unique('Level'), toneFile({ seconds: 3, from: 1000, volume }, RATE, 2));
    for (const url of [sound.m4aUrl, sound.mp4Url]) {
      const { loudness, peak } = level(await file(who, url));
      expect(Math.abs(loudness + 16), `${volume}: ${loudness}`).toBeLessThan(1);
      expect(peak).toBeLessThan(0);
    }
  }
});

test('silence stays silent', async ({ people }) => {
  const who = await people.admin(), sound = await added(who, unique('Silence'), toneFile({ seconds: 1, from: 440, volume: 0 }));
  expect(Math.max(...samples(await file(who, sound.m4aUrl)).map(Math.abs))).toBeLessThan(0.001);
});

test('originals and other files cannot be downloaded', async ({ people }) => {
  const who = await people.admin(), sound = await added(who, unique('Private'));
  for (const p of [`/media/originals/${sound.id}`, `/media/../private/originals/${sound.id}`, `/media/..%2fprivate%2foriginals%2f${sound.id}`, '/media/..%2f..%2fpackage.json', '/media/%2e%2e/%2e%2e/package.json', '/media/sounds', '/.local/db', '/.env.local'])
    expect((await who.get(p)).status(), p).toBe(404);
});

test('parts of a file, as players ask for them', async ({ people }) => {
  const who = await people.admin(), { m4aUrl } = await added(who, unique('Range')), whole = await file(who, m4aUrl);
  const part = await who.get(m4aUrl, { headers: { Range: 'bytes=10-19' } });
  expect(part.status()).toBe(206);
  expect(part.headers()['content-range']).toBe(`bytes 10-19/${whole.length}`);
  expect(await part.body()).toEqual(whole.subarray(10, 20));
  expect((await who.get(m4aUrl, { headers: { Range: `bytes=${whole.length}-` } })).status()).toBe(416);
});

test.describe('the form', () => {
  const submit = (page: Page) => page.getByRole('button', { name: 'Add sound' });
  const pick = (page: Page, f: string | { name: string; mimeType: string; buffer: Buffer }) => page.locator('[type=file]').setInputFiles(f);
  const sound = (seconds = 2) => ({ name: 'tone.wav', mimeType: 'audio/wav', buffer: toneFile({ seconds, from: 440 }) });
  const opened = (page: Page) => page.getByRole('status').getByRole('link');
  test.beforeEach(async ({ page, people }) => {
    await people.inBrowser(page, await people.admin());
    await page.goto('/upload');
    await expect(page.getByLabel('Title')).toBeVisible();
  });

  test('pick, crop, listen and add', async ({ page }) => {
    const title = unique('From the form');
    await pick(page, sound(4));
    await page.getByLabel('Title').fill(title);
    await expect(page.locator('.final h2')).toHaveText(title);
    await expect(page.getByText('Keeps 0:00.0 – 0:04.0')).toBeVisible();
    await page.getByRole('slider', { name: 'End' }).fill('3');
    await page.getByRole('slider', { name: 'Start' }).fill('1');
    await expect(page.getByText('Keeps 0:01.0 – 0:03.0')).toBeVisible();
    await page.getByRole('button', { name: 'Reset' }).tap();
    await expect(page.getByText('Keeps 0:00.0 – 0:04.0')).toBeVisible();
    await page.getByRole('slider', { name: 'Start' }).fill('2.5');
    await page.getByRole('button', { name: 'Play preview' }).tap();
    await expect(page.getByRole('button', { name: 'Pause preview' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play preview' })).toBeVisible();
    await submit(page).tap();
    await expect(opened(page)).toHaveText(`Open ${title}`, { timeout: 20_000 });
    // Ready for the next one.
    await expect(page.getByLabel('Title')).toHaveValue('');
    await expect(page.locator('.crop')).toHaveCount(0);
    await opened(page).tap();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('.time')).toHaveText('0:02');
  });

  test('a file over 30 seconds keeps the first 30', async ({ page }) => {
    const title = unique('Over 30');
    await pick(page, { name: 'long.wav', mimeType: 'audio/wav', buffer: Buffer.from(wav([tone({ seconds: 45, from: 440 }, 8000)], 8000)) });
    await expect(page.getByText('This file is 0:45.0 long. Keep up to 30 seconds.')).toBeVisible();
    await page.getByLabel('Title').fill(title);
    await submit(page).tap();
    await expect(opened(page)).toHaveText(`Open ${title}`, { timeout: 40_000 });
    await opened(page).tap();
    await expect(page.locator('.time')).toHaveText('0:30');
  });

  test('a file over 4 MB is cut in the browser', async ({ page, people }) => {
    const title = unique('Over 4 MB'), buffer = toneFile({ seconds: 60, from: 200, to: 1400 }, 44_100, 2);
    expect(buffer.length).toBeGreaterThan(10_000_000);
    let sent = 0;
    page.on('request', (r) => { if (r.url().endsWith('/api/admin/sounds')) sent = Number(r.headers()['content-length'] ?? r.postDataBuffer()?.length ?? 0); });
    await pick(page, { name: 'big.wav', mimeType: 'audio/wav', buffer });
    await page.getByRole('slider', { name: 'Start' }).fill('25');
    await page.getByRole('slider', { name: 'End' }).fill('50');
    await page.getByRole('slider', { name: 'Start' }).fill('40');
    await page.getByLabel('Title').fill(title);
    await submit(page).tap();
    await expect(opened(page)).toHaveText(`Open ${title}`, { timeout: 40_000 });
    expect(sent).toBeLessThan(4 * 1024 * 1024);
    const who = await people.guest(), html = await (await who.get((await opened(page).getAttribute('href'))!)).text();
    const data = samples(await file(who, html.match(/\/media\/sounds\/[^"\\]+?\.m4a/)![0]));
    expect(Math.abs(data.length / RATE - 10)).toBeLessThan(0.1);
    // At 40 seconds the pitch is 200 + 40 × 20.
    expect(Math.abs(pitch(data, 0.1) - 1000)).toBeLessThan(40);
  });

  test('files that are too big or too long are refused before uploading', async ({ page }, info) => {
    const requests: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('/api/admin/sounds')) requests.push(r.url()); });
    const huge = info.outputPath('huge.wav'), fd = openSync(huge, 'w');
    writeSync(fd, Buffer.from([0]), 0, 1, 50 * 1024 * 1024);
    closeSync(fd);
    await pick(page, huge);
    await expect(page.getByText('Files can be at most 50 MB.')).toBeVisible();
    await expect(submit(page)).toBeDisabled();
    const long = info.outputPath('long.wav');
    writeFileSync(long, wav([new Float32Array(16 * 60 * 8000)], 8000));
    await pick(page, long);
    await expect(page.getByText('Files over 4 MB can be at most 15 minutes long.')).toBeVisible();
    await pick(page, { name: 'junk.mp3', mimeType: 'audio/mpeg', buffer: Buffer.alloc(5 * 1024 * 1024, 'x') });
    await expect(page.getByText('This browser cannot open the file, so it can be at most 4 MB.')).toBeVisible({ timeout: 8000 });
    await pick(page, sound());
    await expect(submit(page)).toBeEnabled();
    expect(requests).toEqual([]);
  });

  test('a file that is not a sound says so', async ({ page }) => {
    await pick(page, { name: 'fake.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not a sound') });
    await page.getByLabel('Title').fill(unique('Fake'));
    await submit(page).tap();
    await expect(page.getByText('That file could not be read.')).toBeVisible({ timeout: 15_000 });
  });

  test('cancelling before and during the upload adds nothing', async ({ page, people }) => {
    const title = unique('Cancelled'), cancel = page.getByRole('button', { name: 'Cancel' });
    await pick(page, sound());
    await page.getByLabel('Title').fill(title);
    await cancel.tap();
    await expect(page.getByLabel('Title')).toHaveValue('');
    await pick(page, sound());
    await page.getByLabel('Title').fill(title);
    // Held back until Cancel was pressed.
    let go = () => {};
    const pressed = new Promise<void>((r) => { go = r; });
    await page.route('**/api/admin/sounds', async (route) => { await pressed; await route.continue(); });
    await submit(page).tap();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await cancel.tap();
    await expect(page.getByText('Cancelling').first()).toBeVisible();
    go();
    await expect(page.getByText('Cancelled, nothing was added.')).toBeVisible({ timeout: 20_000 });
    expect(await listed(await people.guest(), title)).toBe(false);
  });

  test('losing the connection says so', async ({ page }) => {
    await page.route('**/api/admin/sounds', (route) => route.abort());
    await pick(page, sound());
    await page.getByLabel('Title').fill(unique('Offline'));
    await submit(page).tap();
    await expect(page.getByText('Network error. Check your profile before trying again.')).toBeVisible();
    await expect(submit(page)).toBeEnabled();
  });
});
