import { request } from '@playwright/test';
import { wav } from '../src/lib/wav.ts';
import { ADMIN, PASSWORD, SITE, SOUNDS } from './site.ts';

const RATE = 32_000;
/** Generated, so no real sounds are needed. */
function tone({ seconds, from, to = from }: (typeof SOUNDS)[number]) {
  const data = new Float32Array(Math.round(seconds * RATE));
  let phase = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] = 0.5 * Math.sin(phase) * Math.min(1, i / 64, (data.length - i) / 64);
    phase += (2 * Math.PI * (from + ((to - from) * i) / data.length)) / RATE;
  }
  return data;
}

export default async function seed() {
  const admin = await request.newContext({ baseURL: SITE, extraHTTPHeaders: { Origin: SITE } });
  const login = await admin.post('/api/auth/dev', { form: { password: PASSWORD } });
  if (!login.ok()) throw new Error(`sign-in: ${login.status()} ${await login.text()}`);
  for (const [i, sound] of SOUNDS.entries()) {
    const buffer = Buffer.from(await new Blob([wav([tone(sound)], RATE)]).arrayBuffer());
    const res = await admin.post('/api/admin/sounds', { multipart: { title: sound.title, file: { name: 'tone.wav', mimeType: 'audio/wav', buffer } } });
    const last = JSON.parse((await res.text()).trim().split('\n').at(-1)!);
    // Without this, a missing ffmpeg would look like a problem in the tests.
    if (!last.sound) throw new Error(`could not add "${sound.title}": ${JSON.stringify(last)}`);
    for (let n = i; n < SOUNDS.length; n++) {
      const counted = await admin.post('/api/count', { data: { id: last.sound.id, kind: 'share' }, headers: { 'x-real-ip': `10.0.${i}.${n}` } });
      if (!counted.ok()) throw new Error(`count: ${counted.status()}`);
    }
  }
  await admin.storageState({ path: ADMIN });
  await admin.dispose();
}
