import { expect, SIZES, Sound, test } from './pads.ts';
import { ADMIN } from '../site.ts';

const IDLE = ['Record', 'Stop', 'Change', 'Effects'];
const buttons = (page: import('@playwright/test').Page) => page.locator('.pad-bar .btn').allTextContents();

test('cancel before the first tap', async ({ pads, page }) => {
  await pads.record();
  await pads.button('Cancel recording').tap();
  expect(await buttons(page)).toEqual(IDLE);
});

test('a block for every tap, and none cover each other', async ({ pads, page }) => {
  await pads.record();
  for (const name of ['Long', 'High', 'Long', 'Low']) await pads.tap(name);
  await page.waitForTimeout(300);
  await expect(pads.blocks).toHaveCount(4);
  const covered = await pads.blocks.evaluateAll((all) => {
    const r = all.map((b) => b.getBoundingClientRect());
    return r.some((a, i) => r.some((b, k) => k > i && a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1));
  });
  expect(covered).toBe(false);
});

test('every pad has its own color', async ({ pads }) => {
  await pads.record();
  for (let i = 0; i < 12; i++) await pads.tap(pads.all.nth(i));
  await expect(pads.blocks).toHaveCount(12);
  expect(await pads.blocks.evaluateAll((all) => new Set(all.map((b) => getComputedStyle(b).backgroundColor)).size)).toBe(12);
});

test('the result is what was tapped', async ({ pads, page }) => {
  await pads.record();
  await pads.tap('Low');
  await page.waitForTimeout(1000);
  await pads.tap('High');
  await page.waitForTimeout(250);
  await pads.stop();
  const s = await pads.recorded(), second = s.onset(0.7);
  expect(s.onset()).toBeLessThan(0.05);
  expect(s.pitch(0.15)).toBeCloseTo(400, -1.5);
  expect(s.peak(0.6, 0.9)).toBeLessThan(0.02);
  expect(second).toBeGreaterThan(0.95);
  expect(s.pitch(second + 0.05)).toBeCloseTo(800, -1.5);
  expect(s.peak(0, s.seconds)).toBeLessThan(0.999);
  // Cut off, but without a click.
  expect(s.peak(s.seconds - 0.001, s.seconds)).toBeLessThan(0.03);
  await expect.poll(pads.live).toBe(0);
});

test('as long as it took @timing', async ({ pads, page }) => {
  await pads.record();
  const from = Date.now();
  await pads.tap('Low');
  await page.waitForTimeout(1000);
  const second = Date.now();
  await pads.tap('High');
  await page.waitForTimeout(400);
  const until = Date.now();
  await pads.stop();
  const s = await pads.recorded();
  expect(Math.abs(s.seconds - (until - from) / 1000)).toBeLessThan(0.2);
  expect(Math.abs(s.onset(0.7) - (second - from) / 1000)).toBeLessThan(0.1);
});

test('play it, then discard it', async ({ pads, page }) => {
  await pads.record();
  await pads.tap('Long');
  await page.waitForTimeout(1500);
  await pads.stop();
  expect(await buttons(page)).toEqual(['Try again', 'Discard']);
  await pads.button('Play mashup').tap();
  await expect(pads.button('Pause mashup')).toBeVisible();
  const before = (await pads.starts()).length;
  await pads.tap('Low');
  expect(await pads.starts()).toHaveLength(before + 1);
  await pads.button('Discard').tap();
  expect(await buttons(page)).toEqual(IDLE);
});

test('try again', async ({ pads, page }) => {
  await pads.record();
  await pads.tap('Low');
  await page.waitForTimeout(400);
  await pads.stop();
  await pads.button('Try again').tap();
  await expect(page.getByText('Tap a pad to start')).toBeVisible();
});

test('drumming past the most at once', async ({ pads, page }) => {
  await pads.record();
  for (let i = 0; i < 40; i++) await pads.tap('Long');
  await page.waitForTimeout(200);
  await pads.stop();
  const s = await pads.recorded();
  expect(s.peak(0, s.seconds)).toBeGreaterThan(0.05);
});

test('two fingers for the first tap', async ({ pads }) => {
  await pads.record();
  await pads.twoFingers('Low', 'High');
  await expect(pads.blocks).toHaveCount(2);
});

test('leaving the app keeps it', async ({ pads, page }) => {
  await pads.record();
  await pads.tap('Long');
  await page.waitForTimeout(500);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(pads.audio).toBeAttached();
});

test('too short', async ({ pads, page }) => {
  await pads.record();
  // Both in one go: real taps are not reliably this fast.
  await page.evaluate(() => {
    document.querySelector('.pad')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    document.querySelector<HTMLButtonElement>('.mashup .play')!.click();
  });
  await expect(page.getByText('That was too short. Try again.')).toBeVisible();
  expect(await buttons(page)).toEqual(IDLE);
});

for (const [width, height] of SIZES) test(`fits ${width} × ${height}`, async ({ pads, page }) => {
  await page.setViewportSize({ width, height });
  await pads.record();
  await pads.tap('Long');
  await page.waitForTimeout(300);
  await pads.fits();
  await pads.stop();
  await pads.fits();
});

test.describe('as admin', () => {
  test.use({ storageState: ADMIN });
  test('use it as a new sound', async ({ pads, page }) => {
    await pads.record();
    await pads.tap('Low');
    await page.waitForTimeout(1000);
    await pads.tap('High');
    await page.waitForTimeout(700);
    await pads.stop();
    expect(await buttons(page)).toEqual(['Use this', 'Try again', 'Discard']);
    await pads.button('Use this').tap();
    await expect(page).toHaveURL('/upload');
    await page.locator('[name=title]').fill('Zebra mashup');
    await expect(page.locator('.crop')).toBeVisible();
    await page.locator('.actions .primary').tap();
    const link = page.getByRole('status').getByRole('link');
    await expect(link).toHaveText(/Zebra mashup/, { timeout: 20_000 });
    const html = await (await page.request.get((await link.getAttribute('href'))!)).text();
    const url = html.match(/\/media\/sounds\/[^"\\]+?\.m4a/)![0];
    const { data, rate } = await page.evaluate(async (u) => {
      const b = await new OfflineAudioContext(1, 1, 32_000).decodeAudioData(await (await fetch(u)).arrayBuffer());
      return { data: [...b.getChannelData(0)], rate: b.sampleRate };
    }, url);
    const s = new Sound(data, rate);
    expect(s.pitch(0.15)).toBeCloseTo(400, -1.5);
    expect(s.pitch(s.onset(0.7) + 0.1)).toBeCloseTo(800, -1.5);
    // It is handed over once.
    await page.goto('/upload');
    await expect(page.locator('[type=file]')).toBeAttached();
    await expect(page.locator('.crop')).toHaveCount(0);
  });
});
