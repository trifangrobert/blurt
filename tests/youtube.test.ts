import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPart } from '../src/fetcher/sidx.ts';
import { isVideoId, readPart, readWant } from '../src/fetcher/part.ts';
import { sign, signedBy } from '../src/fetcher/sign.ts';
import { parseInstagram } from '../src/lib/instagram.ts';
import { parseTikTok } from '../src/lib/tiktok.ts';
import { parseLink, parseTime, showTime } from '../src/lib/youtube.ts';

const ID = 'aqz-KE-bpKQ';
test('links to a video', () => {
  for (const link of [`https://www.youtube.com/watch?v=${ID}`, `http://youtube.com/watch?app=desktop&v=${ID}&list=PL1`, `https://m.youtube.com/watch?v=${ID}`, `https://music.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`, `youtu.be/${ID}`, `https://www.youtube.com/shorts/${ID}?feature=share`, `https://youtube.com/live/${ID}`, ` Look at this https://youtu.be/${ID} haha`])
    assert.deepEqual(parseLink(link), { id: ID, at: 0, short: link.includes('/shorts/') }, link);
  for (const [t, at] of [['t=83', 83], ['t=83s', 83], ['t=1m23s', 83], ['start=5', 5], ['t=nope', 0]] as const) assert.deepEqual(parseLink(`https://youtu.be/${ID}?${t}`), { id: ID, at, short: false });
});
test('links that are not', () => {
  for (const link of ['', 'hello', ID, 'https://youtube.com/', 'https://www.youtube.com/@someone', 'https://www.youtube.com/playlist?list=PL1', `https://youtube.com.evil.com/watch?v=${ID}`, `https://evil.com/youtu.be/${ID}`,
    `https://evilyoutube.com/watch?v=${ID}`, `https://youtube.com@evil.com/watch?v=${ID}`, 'https://youtu.be/--exec', `https://youtu.be/${ID}x`, `file:///youtu.be/${ID}`, `https://vimeo.com/${ID}`])
    assert.equal(parseLink(link), null, link);
  for (const id of [null, 5, '', '../../../etc', `${ID}\n`, 'a'.repeat(12)]) assert.equal(isVideoId(id), false);
});
test('times', () => {
  for (const [text, seconds] of [['0', 0], ['83', 83], ['1:23', 83], ['01:02:03', 3723], ['1m23s', 83], ['2h', 7200], [' 1:05 ', 65]] as const) assert.equal(parseTime(text), seconds, text);
  for (const text of ['', 'x', '1:', '1:75', '1:2:3:4', '-5', '1.5', '99:99:99', '86400']) assert.equal(parseTime(text), null, text);
  assert.deepEqual([0, 83, 3723].map(showTime), ['0:00', '1:23', '1:02:03']);
});

function index(wide: boolean, sizes: number[], seconds: number) {
  const other = Buffer.alloc(24), b = Buffer.alloc((wide ? 40 : 32) + sizes.length * 12), at = wide ? 40 : 32;
  other.writeUInt32BE(24); other.write('ftyp', 4);
  b.writeUInt32BE(b.length); b.write('sidx', 4); b[8] = wide ? 1 : 0; b.writeUInt32BE(1000, 16); b.writeUInt16BE(sizes.length, at - 2);
  sizes.forEach((size, i) => { b.writeUInt32BE(size, at + i * 12); b.writeUInt32BE(seconds * 1000, at + i * 12 + 4); });
  return Buffer.concat([other, b]);
}
test('which bytes hold a stretch of time', () => {
  for (const wide of [false, true]) {
    const file = index(wide, [100, 200, 300, 400], 10), first = file.length;
    assert.deepEqual(findPart(file, 0, 5), { header: 24, from: first, to: first + 100, starts: 0 });
    assert.deepEqual(findPart(file, 12, 25), { header: 24, from: first + 100, to: first + 600, starts: 10 });
    assert.deepEqual(findPart(file, 35, 80), { header: 24, from: first + 600, to: first + 1000, starts: 30 });
    assert.equal(findPart(file, 40, 85), null);
    assert.throws(() => findPart(file.subarray(0, 60), 0, 5));
  }
  assert.throws(() => findPart(Buffer.alloc(100), 0, 5));
});
test('a part of a video', () => {
  assert.deepEqual(readPart({ video: ID, start: 0, end: 121, more: 1 }), { video: ID, start: 0, end: 121 });
  for (const v of [null, 'x', {}, { video: ID }, { video: ID, start: 0, end: 122 }, { video: ID, start: 5, end: 5 }, { video: ID, start: -1, end: 5 }, { video: ID, start: '0', end: 5 }, { video: ID, start: NaN, end: 5 }, { video: '--exec', start: 0, end: 5 }]) assert.equal(readPart(v), null);
});
test('only fresh requests with the right signature', () => {
  const secret = 's'.repeat(32), now = 1_800_000_000_000, h = sign(secret, 'body', now), ok = (b = 'body', s = secret, t: unknown = h['X-Time'], sig: unknown = h['X-Signature'], at = now) => signedBy(s, b, t, sig, at);
  assert.equal(ok(), true);
  assert.equal(ok('other'), false);
  assert.equal(ok('body', 'x'.repeat(32)), false);
  assert.equal(ok('body', secret, String(now + 1)), false);
  assert.equal(ok('body', secret, null, null), false);
  assert.equal(ok('body', secret, h['X-Time'], 'f'.repeat(63)), false);
  assert.equal(ok('body', secret, h['X-Time'], h['X-Signature'], now + 61_000), false);
  assert.equal(signedBy('', 'body', ...Object.values(sign('', 'body', now)) as [string, string], now), false);
});

test('links to a TikTok', () => {
  const POST = '7725882316635098398';
  for (const link of [`https://www.tiktok.com/@nba/video/${POST}`, `https://www.tiktok.com/@some.one_1/video/${POST}?is_from_webapp=1`, `tiktok.com/@a/photo/${POST}`, `https://m.tiktok.com/v/${POST}.html`, `Look https://www.tiktok.com/@nba/video/${POST} haha`]) assert.equal(parseTikTok(link), POST, link);
  for (const [link, post] of [['https://vm.tiktok.com/ZMe3kThtA/', 'vm/ZMe3kThtA'], ['vt.tiktok.com/ZSabc12', 'vt/ZSabc12'], ['https://www.tiktok.com/t/ZTabc12/', 't/ZTabc12']]) assert.equal(parseTikTok(link), post);
  for (const link of ['', POST, 'https://www.tiktok.com/', 'https://www.tiktok.com/@nba', 'https://www.tiktok.com/@nba/live', 'https://www.tiktok.com/music/x-7725882316635098398', `https://tiktok.com.evil.com/@a/video/${POST}`, `https://eviltiktok.com/@a/video/${POST}`,
    `https://tiktok.com@evil.com/@a/video/${POST}`, `https://evil.com/vm.tiktok.com/ZMabc12`, 'https://vm.tiktok.com/--exec', 'https://vm.tiktok.com/', `https://youtu.be/${ID}`]) assert.equal(parseTikTok(link), null, link);
  assert.deepEqual(readWant({ tiktok: POST, video: ID }), { tiktok: POST });
  assert.deepEqual(readWant({ video: ID, start: 0, end: 30 }), { video: ID, start: 0, end: 30 });
  for (const tiktok of [null, 5, '', `${POST}\n`, 'vm/a/b', 'https://vm.tiktok.com/ZMabc12', '--exec']) assert.equal(readWant({ tiktok }), null);
});

test('links to a reel', () => {
  const REEL = 'DhQ66vMRJGu';
  for (const link of [`https://www.instagram.com/reel/${REEL}/?evlk=MWd4cWQ2aTJnc3BtZQ==`, `instagram.com/reels/${REEL}`, `https://m.instagram.com/p/${REEL}/`, `https://www.instagram.com/tv/${REEL}/`, `https://www.instagram.com/some.one/reel/${REEL}/`, `Look https://www.instagram.com/reel/${REEL}/ haha`]) assert.equal(parseInstagram(link), REEL, link);
  for (const link of ['', REEL, 'https://www.instagram.com/', 'https://www.instagram.com/some.one/', 'https://www.instagram.com/reels/audio/1234567890/', `https://www.instagram.com/share/reel/${REEL}/`, 'https://www.instagram.com/stories/some.one/1234567890/',
    `https://instagram.com.evil.com/reel/${REEL}/`, `https://evilinstagram.com/reel/${REEL}/`, `https://instagram.com@evil.com/reel/${REEL}/`, 'https://www.instagram.com/reel/--x/', `https://youtu.be/${ID}`]) assert.equal(parseInstagram(link), null, link);
  assert.deepEqual(readWant({ instagram: REEL, video: ID }), { instagram: REEL });
  for (const instagram of [null, 5, '', `${REEL}\n`, `p/${REEL}`, 'x'.repeat(39)]) assert.equal(readWant({ instagram }), null);
});
