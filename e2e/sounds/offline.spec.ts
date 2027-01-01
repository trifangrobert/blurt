import { added, expect, test, unique } from '../people.ts';

test('the main page opens and works offline', async ({ page, people, context }) => {
  const sound = await added(await people.uploader(), unique('Offline'));
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  // Later visits go through the service worker. It keeps the code it sees, but the browser answers some files itself.
  await page.reload();
  await expect.poll(() => page.evaluate(async () => {
    const all = await Promise.all((await caches.keys()).map(async (k) => (await caches.open(k)).keys()));
    return all.flat().filter((r) => r.url.includes('/_next/static/')).length;
  })).toBeGreaterThan(3);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: sound.title })).toBeVisible();
  await page.getByLabel('Search sounds').fill('nothing like this');
  await expect(page.getByText('No sounds match.')).toBeVisible();
});
