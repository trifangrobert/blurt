#!/usr/bin/env node
// Stands in for yt-dlp. The video's id says what happens.
const id = new URL(process.argv.at(-1)).searchParams.get('v');
const REFUSED = {
  'blocked----': 'Sign in to confirm you’re not a bot. Use --cookies-from-browser', 'private----': 'Private video. Sign in if you have been granted access', 'adults-----': 'Sign in to confirm your age.',
  'broken-----': 'Unable to extract something',
};
if (Object.keys(process.env).some((k) => /SECRET|TOKEN|DATABASE|GOOGLE/.test(k))) { console.error('was given secrets'); process.exit(1); }
if (REFUSED[id]) { console.error(`ERROR: [youtube] ${id}: ${REFUSED[id]}`); process.exit(1); }
const host = id === 'elsewhere--' ? 'example.com' : 'checks.googlevideo.com';
console.log(JSON.stringify({ url: `https://${host}/${id}`, http_headers: { 'User-Agent': 'checks' }, available_at: id === 'waits------' ? Math.floor(Date.now() / 1000) + 2 : null, is_live: id === 'live-------' }));
