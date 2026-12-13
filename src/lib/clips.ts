import type { Part } from '@/fetcher/part';
import { MIN_SECRET, sign } from '@/fetcher/sign';
import { MAX_BYTES } from './limits';

// The program in src/fetcher, on a computer YouTube answers.
const settings = () => ({ url: process.env.FETCHER_URL ?? '', secret: process.env.FETCHER_SECRET ?? '' });
export const canClip = () => { const { url, secret } = settings(); return Boolean(url) && secret.length >= MIN_SECRET; };
export type Clip = { sound: ArrayBuffer } | { error: string; status: number };

const AWAY: Clip = { error: 'YouTube links are not available right now. You can upload a file.', status: 503 };
const FAILED: Clip = { error: 'Could not get the sound from that video. Try another one, or upload a file.', status: 502 };

export async function getClip(part: Part): Promise<Clip> {
  if (!canClip()) return AWAY;
  const { url, secret } = settings(), body = JSON.stringify(part);
  try {
    const res = await fetch(new URL('/clip', url), { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...sign(secret, body) }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(90_000) });
    if (res.ok && res.headers.get('content-type') === 'audio/mp4') {
      const sound = await res.arrayBuffer();
      return sound.byteLength <= MAX_BYTES ? { sound } : FAILED;
    }
    const said = ((await res.json().catch(() => null)) as { error?: unknown } | null)?.error;
    if (res.status === 422 && typeof said === 'string') return { error: said, status: 422 };
    console.error('the fetcher answered', res.status);
    return res.status === 500 ? FAILED : AWAY;
  } catch (e) {
    console.error('the fetcher did not answer', e);
    return AWAY;
  }
}
