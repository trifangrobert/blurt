import { added, expect, somebody, test, unique } from '../people.ts';

test('ask for access, get approved, and upload', async ({ page, people, browser, baseURL }) => {
  const person = somebody('Newcomer');
  await people.inBrowser(page, await people.signedIn(person));
  await page.goto('/upload');
  await page.getByRole('button', { name: 'Request access' }).tap();
  await expect(page.getByText('Request sent')).toBeVisible();

  const other = await browser.newContext({ baseURL }), admin = await other.newPage();
  await people.inBrowser(admin, await people.admin());
  await admin.goto('/');
  await expect(admin.getByRole('link', { name: /^Admin, \d+ waiting$/ })).toBeVisible();
  await admin.goto('/admin');
  const card = admin.getByRole('listitem').filter({ hasText: person.email });
  await expect(card).toContainText('Wants to add sounds');
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(card).toContainText('Uploader');
  await other.close();

  await page.reload();
  await expect(page.getByLabel('Title')).toBeVisible();
});

test('decline, approve after all, then remove', async ({ page, people }) => {
  const person = somebody('Declined');
  await people.asked(person);
  await people.inBrowser(page, await people.admin());
  await page.goto('/admin');
  const card = page.getByRole('listitem').filter({ hasText: person.email });
  await card.getByRole('button', { name: 'Decline' }).tap();
  await expect(card).toContainText('Declined');
  await card.getByRole('button', { name: 'Approve' }).tap();
  await expect(card).toContainText('Uploader');
  await card.getByRole('button', { name: 'Remove' }).tap();
  await card.getByRole('button', { name: 'Back' }).tap();
  await card.getByRole('button', { name: 'Remove' }).tap();
  await card.getByRole('button', { name: 'Confirm' }).tap();
  await expect(card).toHaveCount(0);
});

test('removing someone with sounds asks what to do with them', async ({ page, people }) => {
  const person = somebody('Busy'), sound = await added(await people.uploader(person), unique('Busy sound'));
  await people.inBrowser(page, await people.admin());
  await page.goto('/admin');
  const card = page.getByRole('listitem').filter({ hasText: person.email });
  await expect(card).toContainText('Uploader, 1 sound');
  await card.getByRole('button', { name: 'Remove' }).tap();
  await expect(card.getByRole('button', { name: 'Keep their sounds' })).toBeVisible();
  page.once('dialog', (d) => d.dismiss());
  await card.getByRole('button', { name: 'Delete their sounds' }).tap();
  expect((await page.request.get(`/s/${sound.slug}`)).status()).toBe(200);
  page.once('dialog', (d) => d.accept());
  await card.getByRole('button', { name: 'Delete their sounds' }).tap();
  await expect(card).toHaveCount(0);
  expect((await page.request.get(`/s/${sound.slug}`)).status()).toBe(404);
});

test('rename and delete your own sound', async ({ page, people }) => {
  const who = await people.uploader(), sound = await added(who, unique('Before')), title = unique('After');
  await people.inBrowser(page, who);
  await page.goto('/profile');
  await page.getByRole('button', { name: `Rename ${sound.title}` }).tap();
  const input = page.getByLabel(`New title for ${sound.title}`);
  await input.fill('Never mind');
  await input.press('Escape');
  await page.getByRole('button', { name: `Rename ${sound.title}` }).tap();
  await input.fill(title);
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByText('Renamed.')).toBeVisible();
  // The link and the audio stay, and the picture is a new one.
  const html = await (await page.request.get(`/s/${sound.slug}`)).text();
  expect(html).toContain(title);
  expect(html).toContain(sound.m4aUrl);
  expect(html).not.toContain(sound.imageUrl);
  expect((await page.request.get(sound.imageUrl)).status()).toBe(404);
  const image = html.match(/\/media\/sounds\/[^"\\]+?\.jpg/)![0];
  expect((await page.request.get(image)).headers()['content-type']).toBe('image/jpeg');

  page.once('dialog', (d) => d.dismiss());
  await page.getByRole('button', { name: `Delete ${title}` }).tap();
  expect((await page.request.get(`/s/${sound.slug}`)).status()).toBe(200);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: `Delete ${title}` }).tap();
  await expect(page.getByText('Deleted.')).toBeVisible();
  await expect(page.getByText('Sounds you add will be listed here.')).toBeVisible();
});

test('titles that are not valid', async ({ people }) => {
  const who = await people.uploader(), sound = await added(who, unique('Valid'));
  for (const title of ['', '   ', 'x'.repeat(81), null, 5]) expect((await who.post('/api/admin/rename', { data: { id: sound.id, title } })).status()).toBe(400);
  expect((await who.post('/api/admin/rename', { data: { id: 'x', title: 'New' } })).status()).toBe(404);
  expect((await who.post('/api/admin/rename', { data: { id: sound.id, title: `  ${sound.title}  ` } })).status()).toBe(204);
});

test('the admin sees who added a sound', async ({ page, people }) => {
  const person = somebody('Owner'), sound = await added(await people.uploader(person), unique('Owned'));
  await people.inBrowser(page, await people.admin());
  await page.goto('/admin/sounds');
  await expect(page.getByRole('listitem').filter({ hasText: sound.title })).toContainText(person.name);
});

test('a public name is shown, can be hidden, and goes with the person', async ({ page, people }) => {
  const person = somebody('Account'), who = await people.uploader(person), sound = await added(who, unique('Named')), guest = await people.guest();
  const name = `DJ ${person.sub.slice(-8)}`, shown = async () => (await (await guest.get(`/s/${sound.slug}`)).text()).includes(name);
  expect(await shown()).toBe(false);
  await people.inBrowser(page, who);
  await page.goto('/profile/details');
  const input = page.getByLabel('Your public name'), save = page.getByRole('button', { name: 'Save name' });
  await expect(save).toBeDisabled();
  await input.fill('<b>');
  await save.tap();
  await expect(page.getByText('Use letters and numbers')).toBeVisible();
  await input.fill(name);
  await save.tap();
  await expect(page.getByText('Saved.')).toBeVisible();
  expect(await shown()).toBe(true);
  await input.fill('');
  await save.tap();
  await expect(page.getByText('Your name is hidden.')).toBeVisible();
  expect(await shown()).toBe(false);
  expect((await who.put('/api/profile', { data: { name } })).status()).toBe(204);
  expect(await shown()).toBe(true);
  expect((await (await people.admin()).delete(`/api/admin/users/google:${person.sub}`)).status()).toBe(204);
  expect(await shown()).toBe(false);
});
