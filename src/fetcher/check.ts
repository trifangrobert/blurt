// Run inside a new container before it takes over, see update.sh. Starts the fetcher and gets a real sound.
import { randomBytes } from 'node:crypto';
import { sign } from './sign.ts';

const secret = process.env.FETCHER_SECRET = randomBytes(32).toString('hex'), url = `http://127.0.0.1:${process.env.FETCHER_PORT ?? 8787}/clip`;
const ask = (body: string, headers: Record<string, string> = sign(secret, body)) => fetch(url, { method: 'POST', body, headers });
const fail = (why: string): never => { console.error(why); process.exit(1); };

await import('./server.ts');
for (let tries = 0; !(await ask('{}', {}).catch(() => null)); tries++) {
  if (tries > 50) fail('It does not start.');
  await new Promise((r) => setTimeout(r, 200));
}
if ((await ask('{}', {})).status !== 401) fail('It answers requests that are not signed.');
if ((await ask('{}')).status !== 400) fail('It does not understand signed requests.');
// Big Buck Bunny. Not a TikTok too: one site having a bad day should not hold back a fix for the other.
const res = await ask(JSON.stringify({ video: 'aqz-KE-bpKQ', start: 0, end: 10 })), sound = Buffer.from(await res.arrayBuffer());
if (!res.ok || sound.toString('latin1', 4, 8) !== 'ftyp') fail(`It could not get a sound from YouTube: ${res.status} ${sound.toString('utf8', 0, 200)}`);
console.log('It works: got a sound from YouTube.');
process.exit(0);
