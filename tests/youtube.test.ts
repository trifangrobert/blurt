import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPart } from '../src/lib/sidx.ts';
import { isVideoId, parseLink, parseTime, showTime } from '../src/lib/youtube.ts';

const ID = 'aqz-KE-bpKQ';
test('links to a video', () => {
  for (const link of [`https://www.youtube.com/watch?v=${ID}`, `http://youtube.com/watch?app=desktop&v=${ID}&list=PL1`, `https://m.youtube.com/watch?v=${ID}`, `https://music.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=abc`, `youtu.be/${ID}`, `https://www.youtube.com/shorts/${ID}?feature=share`, `https://youtube.com/live/${ID}`, ` Look at this https://youtu.be/${ID} haha`])
    assert.deepEqual(parseLink(link), { id: ID, at: 0 }, link);
  for (const [t, at] of [['t=83', 83], ['t=83s', 83], ['t=1m23s', 83], ['start=5', 5], ['t=nope', 0]] as const) assert.deepEqual(parseLink(`https://youtu.be/${ID}?${t}`), { id: ID, at });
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
