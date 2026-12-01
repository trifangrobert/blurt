import { expect, SIZES, test, type Pads } from './pads.ts';

const NONE = Array(12).fill('');
async function panel(pads: Pads, effect: string) {
  await pads.button('Effects').tap();
  await pads.effects.getByRole('button', { name: effect }).tap();
}

test('nothing shows until it is used', async ({ pads }) => {
  await expect(pads.effects).toHaveCount(0);
  await expect(pads.effectsOn).toHaveCount(0);
});

test('paint pads, and again takes it off', async ({ pads }) => {
  const normal = await pads.plays('Low'), seconds = { Fast: normal / 1.4, Deep: normal / 0.72, Reverse: normal, Echo: normal + 1.6 };
  for (const [effect, expected] of Object.entries(seconds)) {
    expect(await pads.paint(effect, pads.all.nth(0))).toBeCloseTo(expected, 1);
    expect((await pads.labels())[0]).toBe(effect);
    await expect(pads.pad(`Low, ${effect.toLowerCase()}`)).toBeVisible();
    expect(await pads.plays(pads.all.nth(0))).toBeCloseTo(expected, 1);
  }
  expect(await pads.paint('Echo', pads.all.nth(0))).toBeCloseTo(normal, 2);
  expect(await pads.labels()).toEqual(NONE);
  await expect(pads.effectsOn).toHaveCount(0);
});

for (const [effect, hertz] of [['Fast', 560], ['Deep', 288]] as const) test(`${effect} is in the recording`, async ({ pads }) => {
  await pads.paint(effect, 'Low');
  const s = await pads.take(`Low, ${effect.toLowerCase()}`, 0.6);
  expect(Math.abs(s.pitch(0.1) - hertz)).toBeLessThan(25);
});

test('Reverse is in the recording', async ({ pads }) => {
  const before = await pads.take('Sweep', 2.2);
  expect(before.pitch(0.3)).toBeLessThan(before.pitch(1.6));
  await pads.paint('Reverse', 'Sweep');
  const after = await pads.take('Sweep, reverse', 2.2);
  expect(after.pitch(0.3)).toBeGreaterThan(after.pitch(1.6));
});

test('Echo is in the recording', async ({ pads }) => {
  const before = await pads.take('Low', 1.3);
  expect(before.peak(0.65, 1.2)).toBeLessThan(0.02);
  await pads.paint('Echo', 'Low');
  const after = await pads.take('Low, echo', 1.3), early = after.peak(0.75, 0.95), late = after.peak(1, 1.2);
  expect(early).toBeGreaterThan(0.02);
  expect(late).toBeLessThan(early);
});

test('all pads, one different, then clear all', async ({ pads }) => {
  await panel(pads, 'Deep');
  await pads.button('All pads').tap();
  await expect(pads.button('All pads')).toHaveAttribute('aria-pressed', 'true');
  expect(await pads.labels()).toEqual(Array(12).fill('Deep'));
  await pads.effects.getByRole('button', { name: 'Echo' }).tap();
  await pads.plays(pads.all.nth(2));
  expect(await pads.labels()).toEqual(Array(12).fill('Deep').with(2, 'Echo'));
  await pads.effects.getByRole('button', { name: 'Normal' }).tap();
  await pads.button('Clear all').tap();
  expect(await pads.labels()).toEqual(NONE);
});

test('the switch turns effects off without forgetting them', async ({ pads }) => {
  const normal = await pads.plays('Low'), fast = await pads.paint('Fast', 'Low');
  await expect(pads.effectsOn).toBeChecked();
  await pads.effectsOn.tap();
  await expect(pads.effectsOn).not.toBeChecked();
  expect((await pads.labels())[0]).toBe('Fast');
  expect(await pads.plays(pads.all.nth(0))).toBeCloseTo(normal, 2);
  await pads.effectsOn.tap();
  expect(await pads.plays(pads.all.nth(0))).toBeCloseTo(fast, 2);
  // Painting means they are wanted.
  await pads.effectsOn.tap();
  await pads.paint('Deep', 'High');
  await expect(pads.effectsOn).toBeChecked();
});

test('the switch works while recording', async ({ pads, page }) => {
  const normal = await pads.plays('Low'), fast = await pads.paint('Fast', 'Low');
  await pads.record();
  await expect(pads.effects).toHaveCount(0);
  await pads.tap(pads.all.nth(0));
  await pads.effectsOn.tap();
  await pads.tap(pads.all.nth(0));
  await expect(pads.blocks).toHaveCount(2);
  const [one, two] = (await pads.starts()).slice(-2);
  expect(one).toBeCloseTo(fast, 2);
  expect(two).toBeCloseTo(normal, 2);
  await page.waitForTimeout(300);
  await pads.stop();
  await expect(pads.effectsOn).toHaveCount(0);
});

test('Record and Change close the panel', async ({ pads }) => {
  await panel(pads, 'Fast');
  await pads.record();
  await expect(pads.effects).toHaveCount(0);
  await pads.button('Cancel recording').tap();
  await panel(pads, 'Fast');
  await pads.button('Change pads').tap();
  await expect(pads.effects).toHaveCount(0);
  await expect(pads.button('Effects')).toBeDisabled();
});

test('one sound with four effects', async ({ pads }) => {
  for (const i of [3, 4, 5]) await pads.choose(pads.all.nth(i), 'Low');
  const normal = await pads.plays(pads.all.nth(0));
  for (const [i, effect] of [[3, 'Fast'], [4, 'Deep'], [5, 'Echo']] as const) await pads.paint(effect, pads.all.nth(i));
  expect((await pads.labels()).slice(0, 6)).toEqual(['', '', '', 'Fast', 'Deep', 'Echo']);
  for (const [i, seconds] of [[0, normal], [3, normal / 1.4], [4, normal / 0.72], [5, normal + 1.6]] as const) expect(await pads.plays(pads.all.nth(i))).toBeCloseTo(seconds, 1);
});

test('picking the same sound keeps the effect, another one starts without', async ({ pads }) => {
  await pads.paint('Fast', 'Low');
  await pads.choose(pads.all.nth(0), 'Low');
  expect((await pads.labels())[0]).toBe('Fast');
  await pads.choose(pads.all.nth(0), 'High');
  expect((await pads.labels())[0]).toBe('');
});

test('dragging takes the effect along', async ({ pads }) => {
  await pads.paint('Deep', 'Low');
  await pads.button('Change pads').tap();
  const to = (await pads.all.nth(7).boundingBox())!;
  await pads.drag(pads.all.nth(0), to.x + to.width / 2, to.y + to.height / 2);
  await expect.poll(pads.labels).toEqual(NONE.with(7, 'Deep'));
});

test('Stop cuts the echo', async ({ pads }) => {
  await pads.paint('Echo', 'Long');
  await pads.tap(pads.pad('Long, echo'));
  await expect.poll(pads.live).toBe(1);
  await pads.silence();
});

for (const [width, height] of [...SIZES, [844, 390]] as const) test(`fits ${width} × ${height}`, async ({ pads, page }) => {
  await page.setViewportSize({ width, height });
  await panel(pads, 'Reverse');
  await pads.button('All pads').tap();
  await pads.fits();
  await pads.button('Done with effects').tap();
  await pads.fits();
  const outside = await pads.all.evaluateAll((all) => all.filter((p) => {
    const r = p.getBoundingClientRect();
    return [...p.querySelectorAll('span, small')].some((t) => { const b = t.getBoundingClientRect(); return b.top < r.top - 1 || b.bottom > r.bottom + 1; });
  }).length);
  expect(outside).toBe(0);
});
