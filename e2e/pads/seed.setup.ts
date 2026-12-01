import { added, expect, test as setup } from '../people.ts';
import { ADMIN } from '../site.ts';
import { toneFile } from '../tone.ts';
import { SOUNDS } from './sounds.ts';

setup('add the sounds', async ({ people }) => {
  setup.setTimeout(120_000);
  const admin = await people.admin();
  for (const [i, sound] of SOUNDS.entries()) {
    const { id } = await added(admin, sound.title, toneFile(sound));
    for (let n = i; n < SOUNDS.length; n++) expect((await admin.post('/api/count', { data: { id, kind: 'share' }, headers: { 'x-real-ip': `10.0.${i}.${n}` } })).status()).toBe(204);
  }
  await admin.storageState({ path: ADMIN });
});
