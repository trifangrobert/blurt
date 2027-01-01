#!/usr/bin/env node
// Stands in for yt-dlp. The video's id says what happens.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const url = new URL(process.argv.at(-1)), id = url.searchParams.get('v');
if (url.hostname.endsWith('tiktok.com')) { tiktok(url.pathname.split('/').filter(Boolean).at(-1)); process.exit(0); }
if (url.hostname === 'www.instagram.com') { instagram(url.pathname.split('/').filter(Boolean).at(-1)); process.exit(0); }
/** Saves a video, unlike for YouTube. Posts end in a number that says what happens. */
function tiktok(post) {
  const fail = (text) => { console.error(`ERROR: ${text}`); process.exit(1); };
  if (Object.keys(process.env).some((k) => /SECRET|TOKEN|DATABASE|GOOGLE/.test(k))) fail('was given secrets');
  if (url.pathname !== `/@_/video/${post}`) fail(`No suitable extractor found for URL ${url}`);
  if (post.endsWith('01')) fail(`[TikTok] ${post}: Your IP address is blocked from accessing this post`);
  if (post.endsWith('02')) { console.log(900); return; }
  if (post.endsWith('04')) fail(`[TikTok] ${post}: Unexpected response from webpage request`);
  const seconds = post.endsWith('05') ? 290 : 4, out = process.argv[process.argv.indexOf('-o') + 1];
  const sound = post.endsWith('03') ? [] : ['-f', 'lavfi', '-i', `sine=600:r=44100:d=${seconds}`, '-c:a', 'aac', '-b:a', '64k'];
  execFileSync(createRequire(import.meta.url)('ffmpeg-static'), ['-v', 'error', '-f', 'lavfi', '-i', `color=c=red:s=64x64:r=5:d=${seconds}`, ...sound, '-c:v', 'libx264', '-f', 'mp4', out]);
  console.log(seconds);
}
/** Saves only the sound, and never knows how long it is. */
function instagram(code) {
  const fail = (text) => { console.error(`ERROR: [Instagram] ${code}: ${text}`); process.exit(1); };
  if (Object.keys(process.env).some((k) => /SECRET|TOKEN|DATABASE|GOOGLE/.test(k))) fail('was given secrets');
  if (url.pathname !== `/p/${code}/`) fail(`No suitable extractor found for URL ${url}`);
  const why = { '01': 'Instagram sent an empty media response. Check if this post is accessible in your browser without being logged-in.', '04': 'Unable to extract something', '06': "This content isn't available to everyone: It can't be seen by certain audiences.",
    '07': 'The webpage request was redirected to the login page. You have exceeded the rate-limit for accessing posts anonymously', '09': 'There is no video in this post' }[code.slice(-2)];
  if (why) fail(why);
  // Too large: skipped without an error.
  if (code.endsWith('08')) return;
  const seconds = { '02': 310, '05': 290 }[code.slice(-2)] ?? 4, out = process.argv[process.argv.indexOf('-o') + 1];
  const made = code.endsWith('03') ? ['-f', 'lavfi', '-i', `color=c=red:s=64x64:r=5:d=${seconds}`, '-c:v', 'libx264'] : ['-f', 'lavfi', '-i', `sine=600:r=44100:d=${seconds}`, '-c:a', 'aac', '-b:a', '64k'];
  execFileSync(createRequire(import.meta.url)('ffmpeg-static'), ['-v', 'error', ...made, '-movflags', '+frag_keyframe+empty_moov', '-f', 'mp4', out]);
}
const REFUSED = {
  'blocked----': 'Sign in to confirm you’re not a bot. Use --cookies-from-browser', 'private----': 'Private video. Sign in if you have been granted access', 'adults-----': 'Sign in to confirm your age.',
  'broken-----': 'Unable to extract something',
};
if (Object.keys(process.env).some((k) => /SECRET|TOKEN|DATABASE|GOOGLE/.test(k))) { console.error('was given secrets'); process.exit(1); }
if (REFUSED[id]) { console.error(`ERROR: [youtube] ${id}: ${REFUSED[id]}`); process.exit(1); }
const host = id === 'elsewhere--' ? 'example.com' : 'checks.googlevideo.com';
console.log(JSON.stringify({ url: `https://${host}/${id}`, http_headers: { 'User-Agent': 'checks' }, available_at: id === 'waits------' ? Math.floor(Date.now() / 1000) + 2 : null, is_live: id === 'live-------' }));
