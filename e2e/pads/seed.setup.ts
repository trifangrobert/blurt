import { added, expect, test as setup } from '../people.ts';
import { ADMIN } from '../site.ts';
import { toneFile } from '../tone.ts';
import { PRESET_SOUNDS, SOUNDS } from './sounds.ts';

setup('add the sounds', async ({ people }) => {
  setup.setTimeout(120_000);
  const admin = await people.admin();
  for (const [i, sound] of SOUNDS.entries()) {
    const { id } = await added(admin, sound.title, toneFile(sound));
    for (let n = i; n < SOUNDS.length; n++) expect((await admin.post('/api/count', { data: { id, kind: 'share' }, headers: { 'x-real-ip': `10.0.${i}.${n}` } })).status()).toBe(204);
  }
  // Kick is the only one that is this high, so it can be recognized.
  await Promise.all(PRESET_SOUNDS.map(async (key) => {
    const file = { name: `${key}.wav`, mimeType: 'audio/wav', buffer: toneFile({ seconds: 0.4, from: key === 'drums-kick' ? 1200 : 300 }) };
    expect((await admin.post('/api/admin/presets', { multipart: { key, file } })).status()).toBe(204);
  }));
  await admin.storageState({ path: ADMIN });
});
