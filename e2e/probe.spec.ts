import { test } from './pads.ts';
[[0, 0, 0], [0, 0, 0], [100, 0, 0], [400, 0, 0], [1000, 0, 0], [0, 200, 0], [0, 0, 1]].forEach(([wait, still, other], n) => test(`probe ${n}`, async ({ pads, page }) => {
  await pads.button('Change pads').tap();
  await page.evaluate(() => { const w = window as unknown as { ev: string[] }; w.ev = []; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'touchstart', 'touchend']) document.addEventListener(t, (e) => w.ev.push(`${t}@${Math.round(e.timeStamp)}`), true); });
  const c = await page.context().newCDPSession(page);
  const mid = async (i: number) => { const b = (await pads.all.nth(i).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const a = await mid(0), z = await mid(7);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  for (const k of [0.25, 0.6, 1]) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (z.x - a.x) * k, y: a.y + (z.y - a.y) * k }] });
  if (still) await page.waitForTimeout(still);
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(wait);
  await page.evaluate(() => { (window as unknown as { ev: string[] }).ev.push('|'); });
  await pads.tap(pads.all.nth(other ? 4 : 0));
  await page.waitForTimeout(800);
  console.log('PROBE', wait, still, other, await page.evaluate(() => (window as unknown as { ev: string[] }).ev.join(' ')), 'OPEN', await pads.dialog.isVisible());
}));
