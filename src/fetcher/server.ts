// Gets sounds from YouTube, TikTok and Instagram for the site. Runs on a computer at home, because YouTube
// refuses most requests from data centers. Needs node 24, yt-dlp and ffmpeg, and no packages.
import { createServer, type IncomingMessage } from 'node:http';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { clip, NoClip } from './clip.ts';
import { instagram } from './instagram.ts';
import { readWant } from './part.ts';
import { MIN_SECRET, signedBy } from './sign.ts';
import { tiktok } from './tiktok.ts';

const SECRET = process.env.FETCHER_SECRET ?? '', PORT = Number(process.env.FETCHER_PORT ?? 8787), HOST = process.env.FETCHER_HOST ?? '127.0.0.1';
// The site allows fewer. This holds even if someone else gets the secret.
const A_DAY = 50, DAY_MS = 86_400_000, MAX_BODY = 1000;
if (SECRET.length < MIN_SECRET) { console.error(`FETCHER_SECRET needs at least ${MIN_SECRET} characters`); process.exit(1); }

// Node gives up on an address after 250 ms, too soon for a small or busy computer.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

async function read(req: IncomingMessage): Promise<string | null> {
  let body = '';
  for await (const chunk of req) if ((body += chunk).length > MAX_BODY) return null;
  return body;
}
let busy = false, recent: number[] = [];
const seen = new Map<string, number>();
/** The same request a second time, while its signature is still good. */
function repeated(signature: string): boolean {
  for (const [s, at] of seen) if (at < Date.now() - 180_000) seen.delete(s);
  if (seen.has(signature)) return true;
  seen.set(signature, Date.now());
  return false;
}

const server = createServer(async (req, res) => {
  const fail = (status: number, error = '') => { if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close' }).end(JSON.stringify({ error })); };
  try {
    if (req.method !== 'POST' || req.url !== '/clip') return fail(404);
    const body = await read(req), signature = req.headers['x-signature'];
    if (body === null || !signedBy(SECRET, body, req.headers['x-time'], signature) || repeated(signature as string)) return fail(401);
    const want = readWant(JSON.parse(body));
    if (!want) return fail(400);
    if (busy) return fail(409);
    recent = recent.filter((t) => t > Date.now() - DAY_MS);
    if (recent.length >= A_DAY) return fail(429);
    recent.push(Date.now());
    busy = true;
    const began = Date.now();
    try {
      const sound = 'tiktok' in want ? await tiktok(want.tiktok) : 'instagram' in want ? await instagram(want.instagram) : await clip(want.video, want.start, want.end);
      res.writeHead(200, { 'Content-Type': 'audio/mp4', 'Content-Length': sound.length }).end(sound);
      console.log(`sent ${Math.round(sound.length / 1024)} KB after ${((Date.now() - began) / 1000).toFixed(1)} s`);
    } finally { busy = false; }
  } catch (e) {
    if (e instanceof NoClip) return fail(422, e.message);
    console.error(e);
    fail(500);
  }
});
server.requestTimeout = 10_000;
server.headersTimeout = 5000;
server.maxConnections = 20;
// Only this machine, unless told otherwise: whatever faces the internet passes requests on.
server.listen(PORT, HOST, () => console.log(`ready on ${PORT}`));
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(0));
