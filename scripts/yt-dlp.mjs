// Puts yt-dlp next to the site while it is built on Vercel. Elsewhere pixi installs it.
// To update: the newest version and the yt-dlp_linux line of SHA2-256SUMS, from github.com/yt-dlp/yt-dlp/releases.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';

const VERSION = '2026.12.12', SHA256 = '57fb976d662123be366065e364f0f4a8924007c2988c7b1ca3b309201333cc7a';
if (process.env.VERCEL) {
  const res = await fetch(`https://github.com/yt-dlp/yt-dlp/releases/download/${VERSION}/yt-dlp_linux`);
  if (!res.ok) throw new Error(`yt-dlp could not be downloaded: ${res.status}`);
  const file = Buffer.from(await res.arrayBuffer()), sum = createHash('sha256').update(file).digest('hex');
  if (sum !== SHA256) throw new Error(`yt-dlp is not the expected file: ${sum}`);
  mkdirSync('.yt-dlp', { recursive: true });
  writeFileSync('.yt-dlp/yt-dlp', file, { mode: 0o755 });
  console.log(`yt-dlp ${VERSION} is ready`);
}
