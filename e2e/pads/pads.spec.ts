import { expect, SIZES, test } from './pads.ts';
import { SOUNDS } from './sounds.ts';

const twelve = SOUNDS.slice(0, 12).map((s) => s.title);

test('the audio clock runs', async ({ pads, page }) => {
  await pads.tap('Low');
  const now = () => page.evaluate(() => window.spy.contexts[0]?.currentTime ?? 0);
  await expect.poll(now).toBeGreaterThan(0.2);
});

test('the twelve most popular, also drawn by the server', async ({ pads, request }) => {
  expect(await pads.names()).toEqual(twelve);
  const html = await (await request.get('/pads')).text();
  expect(html.match(/class="pad /g)).toHaveLength(12);
});

test('the main page leads to the pads', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Pads' }).tap();
  await expect(page).toHaveURL('/pads');
});

test('taps overlap and Stop ends them all', async ({ pads, page }) => {
  await expect(pads.button('Stop')).toBeDisabled();
  for (const name of ['Long', 'Sweep', 'High']) await pads.tap(name);
  expect(await pads.starts()).toHaveLength(3);
  expect(await pads.live()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.pad[data-on]')).not.toHaveCount(0);
  await pads.silence();
  await expect(page.locator('.pad[data-on]')).toHaveCount(0);
});

test('one pad plays several times at once', async ({ pads }) => {
  for (let i = 0; i < 3; i++) await pads.tap('Long');
  expect(await pads.live()).toBe(3);
  await expect(pads.pad('Long').locator('i')).toHaveCount(3);
});

test('at most 32 at once', async ({ pads, page }) => {
  for (let i = 0; i < 40; i++) await pads.tap('Long');
  expect(await pads.starts()).toHaveLength(40);
  // A few more are still fading out.
  expect(await page.evaluate(() => window.spy.most)).toBeLessThan(38);
  await pads.silence();
});

test('two fingers', async ({ pads }) => {
  await pads.twoFingers('Low', 'High');
  await expect.poll(async () => (await pads.starts()).length).toBe(2);
});

test('a sound ends by itself', async ({ pads, page }) => {
  await pads.tap('Low');
  await expect.poll(pads.live).toBe(0);
  await expect(page.locator('.pad[data-on]')).toHaveCount(0);
});

test('keyboard and mouse', async ({ pads }) => {
  await pads.pad('High').focus();
  await pads.page.keyboard.press('Enter');
  expect(await pads.starts()).toHaveLength(1);
  await pads.pad('Low').click();
  expect(await pads.starts()).toHaveLength(2);
});

test('taps are not counted as plays', async ({ pads, page }) => {
  const counted: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/count')) counted.push(r.url()); });
  await pads.plays('Low');
  await page.waitForTimeout(300);
  expect(counted).toEqual([]);
});

test('leaving the page ends the sound', async ({ pads, page }) => {
  await pads.tap('Long');
  await page.getByRole('link', { name: 'All sounds' }).tap();
  await expect(page).toHaveURL('/');
  await expect.poll(() => page.evaluate(() => window.spy.contexts.map((c) => c.state))).toEqual(['closed']);
});

test('a sound that does not load can be tried again', async ({ page, pads }) => {
  await page.route(/\.m4a/, (route) => (/\/low/.test(route.request().url()) ? route.abort() : route.continue()));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.goto('/pads');
  await expect(page.locator('.pad[data-failed]')).toHaveText('Low');
  await page.unroute(/\.m4a/);
  await pads.tap('Low');
  await expect(page.locator('.pad[data-failed]')).toHaveCount(0);
  await pads.loaded();
  await pads.plays('Low');
});

test('change a pad, for this visit only', async ({ pads, page }) => {
  await pads.button('Change pads').tap();
  await expect(pads.button('Record')).toBeDisabled();
  await pads.tap(pads.all.nth(0));
  await expect(pads.dialog).toBeVisible();
  expect(await pads.starts()).toEqual([]);
  // The search box would bring up the keyboard.
  await expect(pads.dialog).toBeFocused();
  const search = page.getByRole('searchbox', { name: 'Search sounds' });
  await search.fill('ib');
  await expect(pads.dialog.getByRole('listitem')).toHaveText(['Ibis']);
  await search.fill('zzzz');
  await expect(pads.dialog.getByText('No sounds match.')).toBeVisible();
  await search.fill('ibis');
  await pads.dialog.getByRole('button', { name: 'Ibis' }).tap();
  expect(await pads.names()).toEqual(['Ibis', ...twelve.slice(1)]);
  await pads.tap(pads.all.nth(1));
  await pads.dialog.getByRole('button', { name: 'Close' }).tap();
  await expect(pads.dialog).toBeHidden();
  await pads.button('Done changing pads').tap();
  await pads.loaded();
  await pads.plays('Ibis');
  await pads.open();
  expect(await pads.names()).toEqual(twelve);
});

test('the same sound on several pads', async ({ pads }) => {
  for (const i of [3, 4, 5]) await pads.choose(pads.all.nth(i), 'Low');
  expect((await pads.names()).filter((n) => n === 'Low')).toHaveLength(4);
  await pads.tap(pads.all.nth(4));
  expect(await pads.all.evaluateAll((all) => all.flatMap((p, i) => (p.hasAttribute('data-on') ? [i] : [])))).toEqual([4]);
});

test.describe('dragging', () => {
  const swapped = (a: number, b: number) => twelve.map((t, i) => (i === a ? twelve[b] : i === b ? twelve[a] : t));
  const center = async (pads: import('./pads.ts').Pads, i: number) => { const b = (await pads.all.nth(i).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };

  test('does not move pads while playing', async ({ pads }) => {
    await pads.drag(pads.all.nth(0), ...await center(pads, 7));
    expect(await pads.names()).toEqual(twelve);
    expect(await pads.starts()).toHaveLength(1);
  });
  test('swaps two pads and keeps the colors in place', async ({ pads, page }) => {
    const colors = () => pads.all.evaluateAll((all) => all.map((p) => p.className)), before = await colors();
    await pads.button('Change pads').tap();
    await pads.drag(pads.all.nth(0), ...await center(pads, 7));
    await expect.poll(pads.names).toEqual(swapped(0, 7));
    expect(await colors()).toEqual(before);
    await expect(pads.dialog).toBeHidden();
    await expect(page.locator('.pad[data-drag], .pad[data-target]')).toHaveCount(0);
    expect(await pads.starts()).toEqual([]);
    await pads.tap(pads.all.nth(0));
    await expect(pads.dialog).toBeVisible();
  });
  test('outside, or when interrupted, changes nothing', async ({ pads, page }) => {
    await pads.button('Change pads').tap();
    await pads.drag(pads.all.nth(0), 380, 20);
    await pads.drag(pads.all.nth(0), ...await center(pads, 7), 'touchCancel');
    await expect(page.locator('.pad[data-drag], .pad[data-target]')).toHaveCount(0);
    expect(await pads.names()).toEqual(twelve);
    await expect(pads.dialog).toBeHidden();
  });
  test('works with a mouse', async ({ pads, page }) => {
    await pads.button('Change pads').tap();
    await page.mouse.move(...await center(pads, 1));
    await page.mouse.down();
    await page.mouse.move(...await center(pads, 11), { steps: 4 });
    await page.mouse.up();
    await expect.poll(pads.names).toEqual(swapped(1, 11));
    await expect(pads.dialog).toBeHidden();
  });
  test('the keyboard opens the list', async ({ pads, page }) => {
    await pads.button('Change pads').tap();
    await pads.all.nth(2).focus();
    await page.keyboard.press('Enter');
    await expect(pads.dialog).toBeVisible();
  });
});

for (const [width, height] of [...SIZES, [844, 390]] as const) test(`fits ${width} × ${height}`, async ({ page, pads }) => {
  await page.setViewportSize({ width, height });
  await pads.fits();
});
