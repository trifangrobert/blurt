import { expect, test } from '../people.ts';
import { toneFile } from '../tone.ts';

test('the admin adds pad set sounds, by file name', async ({ page, people }) => {
  const admin = await people.admin(), guest = await people.guest(), file = (name: string, from = 300) => ({ name, mimeType: 'audio/wav', buffer: toneFile({ seconds: 0.3, from }) });
  const url = async () => (await (await guest.get('/pads')).text()).match(/\/media\/presets\/party-pop\/\w+\.m4a/)?.[0];
  await people.inBrowser(page, admin);
  await page.goto('/admin/sounds');
  const input = page.getByLabel('Add pad set sounds');
  await expect(page.getByText(/^Pad sets: \d+ of 36 sounds$/)).toBeVisible();
  await input.setInputFiles([file('party-pop.wav'), file('Arcade-Coin.wav'), file('holiday.wav'), { name: 'drums-kick.wav', mimeType: 'audio/wav', buffer: Buffer.from('not a sound') }]);
  await expect(page.getByText('Added 2. Not added: drums-kick.wav. 1 not part of a pad set.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Pad sets: 2 of 36 sounds')).toBeVisible();
  const first = (await url())!;
  expect((await guest.get(first)).headers()['content-type']).toBe('audio/mp4');
  // Again replaces it.
  await input.setInputFiles([file('party-pop.wav', 500)]);
  await expect(page.getByText('Added 1.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Pad sets: 2 of 36 sounds')).toBeVisible();
  expect(await url()).not.toBe(first);
  expect((await guest.get(first)).status()).toBe(404);
});
