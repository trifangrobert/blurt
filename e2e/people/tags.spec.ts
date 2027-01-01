import type { APIRequestContext, Page } from '@playwright/test';
import type { Sound } from '../../src/lib/types.ts';
import { added, expect, test, unique } from '../people.ts';
import { picture } from '../picture.ts';

let made = 0;
const short = (name: string) => `${name} ${process.pid.toString(36)}${Date.now().toString(36).slice(-5)}${made++}`;
const file = (name: string, buffer = picture(40, 40)) => ({ name, mimeType: 'image/png', buffer });
const create = (admin: APIRequestContext, name: string, buffer = picture(40, 40)) => admin.post('/api/admin/tags', { multipart: { name, file: file('x.png', buffer) } });
const tagged = async (who: APIRequestContext, s: Sound, tags: unknown) => (await who.put(`/api/admin/sounds/${s.id}/tags`, { data: { tags } })).status();
/** Makes tags and gives back their ids, which only the pages know. */
async function tags(page: Page, admin: APIRequestContext, ...names: string[]) {
  for (const n of names) expect((await create(admin, n)).status()).toBe(204);
  const html = (await (await admin.get('/admin/tags')).text()).replaceAll('\\"', '"');
  return names.map((n) => html.match(new RegExp(`"id":"([0-9a-f-]{36})","name":"${n}"`))![1]);
}
const card = (page: Page, s: Sound) => page.locator(`#sound-${s.id}`);
const stickers = (page: Page, s: Sound) => card(page, s).locator('.stickers button');

test('the admin adds tags by file name, gives one a new picture, renames and deletes', async ({ page, people }) => {
  const admin = await people.admin(), a = short('Car'), b = short('Cube'), renamed = short('Van');
  await people.inBrowser(page, admin);
  await page.goto('/admin/tags');
  const input = page.getByLabel('Add tags'), row = (name: string) => page.getByRole('listitem').filter({ hasText: name });
  await input.setInputFiles([file(`${a}.png`), file(`${b}.png`), file('broken.png', Buffer.from('not a picture')), file(`${'long'.repeat(10)}.png`)]);
  await expect(page.getByText(/^Added 2\. Not added: broken\.png, (long)+\.png\./)).toBeVisible();
  const sound = await added(admin, unique('Tagged')), [idA, idB] = await tags(page, admin, a, b);
  expect(await tagged(admin, sound, [idA, idB])).toBe(204);

  await page.reload();
  await expect(row(a)).toContainText('1 sound');
  const picked = row(a).locator('img'), first = (await picked.getAttribute('src'))!;
  expect((await admin.get(first)).headers()['content-type']).toBe('image/png');
  await input.setInputFiles([file(`${a.toUpperCase()}.png`, picture(60, 30))]);
  await expect(page.getByText('Added 1.')).toBeVisible();
  await expect(row(a.toUpperCase())).toContainText('1 sound');
  await expect(picked).not.toHaveAttribute('src', first);
  expect((await admin.get(first)).status()).toBe(404);

  await row(a).getByRole('button', { name: /^Rename/ }).tap();
  const name = page.getByLabel(/^New name for/);
  await name.fill(b.toUpperCase());
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByText('There is already a tag with that name.')).toBeVisible();
  await name.fill(renamed);
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByText('Renamed.')).toBeVisible();

  const last = (await row(renamed).locator('img').getAttribute('src'))!;
  page.once('dialog', (d) => { expect(d.message()).toContain('It comes off 1 sound.'); d.accept(); });
  await row(renamed).getByRole('button', { name: /^Delete/ }).tap();
  await expect(page.getByText('Deleted.')).toBeVisible();
  expect((await admin.get(last)).status()).toBe(404);
  await page.goto('/');
  await expect(stickers(page, sound)).toHaveCount(1);
  await expect(stickers(page, sound)).toHaveAccessibleName(`Show only ${b}`);
});

test('a picture is cut to its shape and gets a white edge', async ({ page, people }) => {
  const admin = await people.admin(), name = short('Shape');
  await people.inBrowser(page, admin);
  await page.goto('/admin/tags');
  // A red dot in a lot of empty space.
  await page.getByLabel('Add tags').setInputFiles([file(`${name}.png`, picture(200, 100, (x, y) => (Math.hypot(x - 40, y - 50) < 20 ? [255, 0, 0, 255] : [0, 0, 0, 0])))]);
  await expect(page.getByText('Added 1.')).toBeVisible();
  const seen = await page.getByRole('listitem').filter({ hasText: name }).locator('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = img.naturalWidth; c.height = img.naturalHeight; x.drawImage(img, 0, 0);
    const at = (px: number, py: number) => [...x.getImageData(px, py, 1, 1).data];
    return { width: c.width, height: c.height, corner: at(2, 2)[3], edge: at(c.width / 2, 6), middle: at(c.width / 2, c.height / 2) };
  });
  expect(Math.abs(seen.width - seen.height)).toBeLessThan(8);
  expect(seen).toMatchObject({ corner: 0, edge: [255, 255, 255, 255], middle: [255, 0, 0, 255] });
});

test('uploaders tag their own sounds, three at most', async ({ page, people }) => {
  const admin = await people.admin(), who = await people.uploader(), sound = await added(who, unique('Mine'));
  const names = ['One', 'Two', 'Three', 'Four'].map(short), ids = await tags(page, admin, ...names);
  await people.inBrowser(page, who);
  await page.goto('/profile');
  const edit = page.getByRole('link', { name: `Edit ${sound.title}` }), tag = (i: number) => page.getByRole('button', { name: names[i], exact: true });
  await edit.tap();
  await expect(tag(3)).toBeHidden();
  await page.locator('summary', { hasText: 'Tags' }).tap();
  for (const i of [2, 0, 1]) await tag(i).tap();
  await expect(tag(3)).toBeDisabled();
  await expect(page.locator('.picked img')).toHaveCount(3);
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.goto('/');
  const shown = () => stickers(page, sound).evaluateAll((all) => all.map((b) => b.getAttribute('title')));
  // In the order they were chosen.
  expect(await shown()).toEqual([names[2], names[0], names[1]]);

  expect(await tagged(await people.uploader(), sound, [])).toBe(404);
  expect(await tagged(who, sound, ids)).toBe(400);
  for (const bad of [null, 'x', [5], ['x'], { length: 0 }]) expect(await tagged(who, sound, bad)).toBe(400);
  await page.reload();
  expect(await shown()).toHaveLength(3);
  // One that is not there is left out, and the same one counts once.
  expect(await tagged(who, sound, [ids[3], ids[3], '00000000-0000-4000-8000-000000000000'])).toBe(204);
  await page.reload();
  expect(await shown()).toEqual([names[3]]);

  // Not only by the owner, and a title stays as it was.
  await page.goto('/profile');
  await edit.tap();
  await expect(tag(3)).toBeHidden();
  await page.locator('summary', { hasText: 'Tags' }).tap();
  await tag(3).tap();
  await page.getByRole('button', { name: 'Save' }).tap();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.goto('/');
  await expect(card(page, sound).locator('h2')).toHaveText(sound.title);
  await expect(stickers(page, sound)).toHaveCount(0);
});

test('only real stickers and names are taken', async ({ people }) => {
  const admin = await people.admin();
  for (const name of ['', '   ', 'x'.repeat(25)]) expect((await create(admin, name)).status()).toBe(400);
  for (const bad of [Buffer.from('<svg/>'), Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), picture(700, 2)]) expect((await create(admin, short('Bad'), bad)).status()).toBe(400);
  expect((await create(admin, short('Big'), Buffer.concat([picture(40, 40), Buffer.alloc(500 * 1024)]))).status()).toBe(413);
});

test('tap a sticker, choose from the list, or search the name', async ({ page, people }) => {
  const admin = await people.admin(), name = short('Game'), other = short('Other'), [id, second] = await tags(page, admin, name, other);
  const one = await added(admin, unique('One')), two = await added(admin, unique('Two')), plain = await added(admin, unique('Plain'));
  expect(await tagged(admin, one, [id])).toBe(204);
  expect(await tagged(admin, two, [second, id])).toBe(204);
  await page.goto('/');
  const titles = page.locator('.card h2'), list = page.getByRole('group', { name: 'Tags', exact: true }), button = (n: string) => list.getByRole('button', { name: n });
  const open = page.getByRole('button', { name: /^Tags/ });
  // Closed at first: the sounds come first.
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toHaveCount(0);
  await stickers(page, two).last().tap();
  await expect(titles).toHaveText([two.title, one.title]);
  await expect(open).toHaveText(name);
  await expect(open).toBeInViewport();
  await page.getByRole('button', { name: 'Show everything' }).tap();
  await expect(card(page, plain)).toBeVisible();
  await open.tap();
  await button(other).tap();
  await expect(titles).toHaveText([two.title]);
  await expect(list).toHaveCount(0);
  // From one tag to another, and off by tapping it again.
  await open.tap();
  await expect(button(other)).toHaveAttribute('aria-pressed', 'true');
  await button(name).tap();
  await expect(titles).toHaveText([two.title, one.title]);
  await open.tap();
  await button(name).tap();
  await expect(card(page, plain)).toBeVisible();
  await expect(open).toHaveText('Tags');
  await page.getByRole('searchbox', { name: 'Search sounds' }).fill(name.toUpperCase());
  await expect(titles).toHaveText([two.title, one.title]);
  // On its own page the sticker only says what it is.
  await page.goto(`/s/${one.slug}`);
  await expect(page.getByRole('img', { name })).toBeVisible();
});

test('stickers do not cover the Sort menu or the heart', async ({ page, people }) => {
  const admin = await people.admin(), ids = await tags(page, admin, ...['A', 'B', 'C'].map(short)), sound = await added(admin, unique('Newest'));
  expect(await tagged(admin, sound, ids)).toBe(204);
  for (const width of [320, 390, 1100]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    // Another test may have added a newer one: compare with this card, not only the first.
    const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!, shown = await box(card(page, sound).locator('.stickers')), heart = await box(card(page, sound).locator('.heart'));
    expect(shown.x).toBeGreaterThan(0);
    expect(shown.y + shown.height).toBeLessThan(heart.y + heart.height / 2);
    const sort = await box(page.getByLabel('Sort')), top = await box(page.locator('.list'));
    expect(top.y - 18).toBeGreaterThan(sort.y + sort.height / 2 + 9);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('choose tags while adding a sound', async ({ page, people }) => {
  const admin = await people.admin(), name = short('New'), title = unique('With tag');
  await tags(page, admin, name);
  await people.inBrowser(page, await people.uploader());
  await page.goto('/upload');
  const { toneFile } = await import('../tone.ts');
  await page.getByLabel('Title').fill(title);
  await page.locator('input[name=file]').setInputFiles({ name: 'a.wav', mimeType: 'audio/wav', buffer: toneFile({ seconds: 1, from: 400 }) });
  const fold = page.locator('summary', { hasText: 'Tags' }), tag = page.getByRole('button', { name, exact: true });
  await expect(tag).toBeHidden();
  await fold.tap();
  await tag.tap();
  await expect(fold.getByRole('img', { name })).toBeVisible();
  await page.getByRole('button', { name: 'Add sound' }).tap();
  await expect(page.getByText('Sound added.')).toBeVisible({ timeout: 30_000 });
  // Empty and folded again, for the next sound.
  await expect(fold).toContainText('None');
  await expect(tag).toBeHidden();
  await page.goto('/');
  await expect(page.locator('.card').filter({ hasText: title }).getByRole('button', { name: `Show only ${name}` })).toBeVisible();
});

test('put one tag on many sounds at once', async ({ page, people }) => {
  const admin = await people.admin(), name = short('Many'), [id, ...others] = await tags(page, admin, name, ...['X', 'Y', 'Z'].map(short)), key = unique('Batch').split(' ')[1];
  const [a, b, c, full] = [await added(admin, `A ${key}`), await added(await people.uploader(), `B ${key}`), await added(admin, `C ${key}`), await added(admin, `Full ${key}`)];
  expect(await tagged(admin, c, [others[0], id])).toBe(204);
  expect(await tagged(admin, full, others)).toBe(204);
  await people.inBrowser(page, admin);
  await page.goto('/admin/tags');
  const choose = page.getByRole('button', { name: `Choose sounds for ${name}` }), list = page.getByRole('dialog'), box = (title: string) => list.getByRole('checkbox', { name: title });
  await choose.tap();
  const save = list.getByRole('button', { name: /^Save/ });
  await expect(save).toBeDisabled();
  await list.getByRole('searchbox').fill(key);
  await expect(list.getByRole('checkbox')).toHaveCount(4);
  await expect(box(c.title)).toBeChecked();
  await expect(box(full.title)).toBeDisabled();
  // Someone changes another sound meanwhile: it must stay.
  expect(await tagged(admin, a, [others[1]])).toBe(204);
  await box(a.title).tap();
  await box(c.title).tap();
  await box(b.title).tap();
  await list.getByRole('searchbox').fill('');
  await expect(save).toHaveText('Save 3 changes');
  await save.tap();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(list).toHaveCount(0);
  await expect(choose).toHaveText('2 sounds');
  // Closing without saving changes nothing.
  await choose.tap();
  await box(a.title).tap();
  await list.getByRole('button', { name: 'Close' }).tap();
  await expect(list).toHaveCount(0);
  await expect(choose).toHaveText('2 sounds');

  const many = async (add: unknown, remove: unknown) => (await admin.patch(`/api/admin/tags/${id}/sounds`, { data: { add, remove } })).status();
  for (const bad of [null, 'x', ['x'], [5]]) expect(await many(bad, [])).toBe(400);
  // Twice, or on a full one, does nothing.
  expect(await many([a.id, full.id], [c.id])).toBe(204);
  await page.goto('/');
  await expect(stickers(page, a)).toHaveCount(2);
  await expect(stickers(page, b)).toHaveCount(1);
  await expect(stickers(page, c)).toHaveCount(1);
  await expect(stickers(page, full)).toHaveCount(3);
});
