import { expect, SIZES, test, type Pads } from './pads.ts';
import { SOUNDS } from './sounds.ts';

const twelve = SOUNDS.slice(0, 12).map((s) => s.title);
const DRUMS = ['Kick', 'Snare', 'Clap', 'Hi-hat', 'Open hat', 'High tom', 'Low tom', 'Crash', 'Rim', 'Cowbell', 'Shaker', '808'];
const row = (pads: Pads) => pads.page.getByRole('group', { name: 'Pad set' });
async function show(pads: Pads, name: string) {
  await row(pads).getByRole('button', { name }).tap();
  await expect(row(pads).getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await expect(pads.group.locator('[aria-busy=true]')).toHaveCount(0);
}

test('Popular first, then the sets in order', async ({ pads }) => {
  await expect(row(pads).getByRole('button')).toHaveText(['Popular', 'Drums', 'Party', 'Arcade']);
  expect(await pads.names()).toEqual(twelve);
  await show(pads, 'Drums');
  expect(await pads.names()).toEqual(DRUMS);
  await show(pads, 'Arcade');
  expect(await pads.names()).toEqual(['Coin', 'Jump']);
  await show(pads, 'Popular');
  expect(await pads.names()).toEqual(twelve);
});

test('switching ends what is playing', async ({ pads }) => {
  await pads.tap('Long');
  await expect.poll(pads.live).toBe(1);
  await show(pads, 'Drums');
  await expect.poll(pads.live).toBe(0);
  await pads.plays('Kick');
});

test('a set can be recorded', async ({ pads }) => {
  await show(pads, 'Drums');
  const s = await pads.take('Kick', 0.5);
  expect(Math.abs(s.pitch(0.1) - 1200)).toBeLessThan(30);
});

test('the row is away while recording, changing and painting', async ({ pads, page }) => {
  await pads.record();
  await expect(row(pads)).toHaveCount(0);
  await pads.tap('Low');
  await page.waitForTimeout(400);
  await pads.stop();
  await expect(row(pads)).toHaveCount(0);
  await pads.button('Discard').tap();
  await expect(row(pads)).toBeVisible();
  for (const [open, close] of [['Change pads', 'Done changing pads'], ['Effects', 'Done with effects']]) {
    await pads.button(open).tap();
    await expect(row(pads)).toHaveCount(0);
    await pads.button(close).tap();
    await expect(row(pads)).toBeVisible();
  }
});

test('each set keeps its changes until the page is loaded again', async ({ pads }) => {
  await pads.paint('Deep', 'Low');
  await show(pads, 'Drums');
  expect(await pads.labels()).toEqual(Array(12).fill(''));
  await pads.choose(pads.all.nth(0), 'Long');
  expect((await pads.names())[0]).toBe('Long');
  await show(pads, 'Popular');
  expect((await pads.labels())[0]).toBe('Deep');
  await show(pads, 'Drums');
  expect((await pads.names())[0]).toBe('Long');
  await pads.open();
  await show(pads, 'Drums');
  expect(await pads.names()).toEqual(DRUMS);
});

test('every set can be mixed, and found by its name', async ({ pads, page }) => {
  await pads.button('Change pads').tap();
  await pads.tap(pads.all.nth(0));
  await page.getByRole('searchbox', { name: 'Search sounds' }).fill('arcade');
  await expect(pads.dialog.getByRole('listitem')).toHaveText(['CoinArcade', 'JumpArcade']);
  await pads.dialog.getByRole('button', { name: 'Coin' }).tap();
  await pads.button('Done changing pads').tap();
  expect(await pads.names()).toEqual(['Coin', ...twelve.slice(1)]);
  await pads.loaded();
  await pads.plays('Coin');
});

test('they are only on the pads', async ({ pads, page, request }) => {
  await page.goto('/');
  await expect(page.locator('.card h2').first()).toBeVisible();
  expect(await page.locator('.card h2').allTextContents()).not.toContain('Kick');
  expect(pads).toBeTruthy();
  expect((await request.get('/s/drums-kick')).status()).toBe(404);
});

for (const [width, height] of [...SIZES, [844, 390]] as const) test(`fits ${width} × ${height}`, async ({ pads, page }) => {
  await page.setViewportSize({ width, height });
  await show(pads, 'Drums');
  await pads.fits();
  await pads.paint('Deep', 'Kick');
  await pads.fits();
});
