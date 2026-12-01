import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCropped, moveEdge, parseCrop, wholeOrFirstPart } from '../src/lib/crop.ts';
import { gainFor, parseLevel } from '../src/lib/loudness.ts';
import { echoed, reversed } from '../src/lib/effects.ts';
import { limiter } from '../src/lib/limiter.ts';
import { cleanName } from '../src/lib/names.ts';
import { safeNext } from '../src/lib/next.ts';
import { parseRange } from '../src/lib/range.ts';
import { fold, matches, newLinkId, slugify } from '../src/lib/slug.ts';
import { cleanTitle } from '../src/lib/title.ts';
import { wav } from '../src/lib/wav.ts';
import { peaks } from '../src/lib/waveform.ts';

test('slugify', () => {
  assert.equal(slugify('You picked the wrong house, fool'), 'you-picked-the-wrong-house-fool');
  assert.equal(slugify("Ce faci, măi țărane? Don't"), 'ce-faci-mai-tarane-dont');
  assert.equal(slugify('../../etc'), 'etc');
  assert.equal(slugify('🔥'), 'sound');
});
test('link ids are random and safe in a URL', () => {
  const ids = Array.from({ length: 1000 }, newLinkId);
  assert.equal(new Set(ids).size, 1000);
  for (const id of ids) assert.match(id, /^[a-km-np-z2-9]{10}$/);
});
test('search folding ignores accents and case', () => assert.ok(fold('Țăran').includes(fold('taran'))));
test('search finds words in any order', () => {
  for (const q of ['', 'house wrong', '  FOOL   picked', 'țaran wrong', 'ali']) assert.ok(matches('You picked the wrong house, fool Țăran Ali', q), q);
  assert.ok(!matches('You picked the wrong house', 'wrong car'));
});
test('rate limit', () => {
  const ok = limiter(2, 1000, 2);
  assert.deepEqual([ok('a', 0), ok('a', 1), ok('a', 2), ok('b', 3), ok('a', 1001)], [true, true, false, true, true]);
  assert.equal(ok('c', 1002), false); // full, and 'a' and 'b' are still counted
  assert.equal(ok('d', 5000), true);
});
test('ranges', () => {
  assert.deepEqual(parseRange('bytes=0-1', 100), { start: 0, end: 1 });
  assert.deepEqual(parseRange('bytes=90-', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.equal(parseRange('bytes=100-', 100), 'invalid');
  assert.equal(parseRange(null, 100), null);
});
test('peaks', () => {
  const pcm = Buffer.alloc(8); pcm.writeInt16LE(16000, 0); pcm.writeInt16LE(-8000, 4);
  assert.deepEqual(peaks(pcm, 2), [1, 0.5]);
});

test('public names', () => {
  assert.equal(cleanName('  Robert   T. '), 'Robert T.');
  assert.equal(cleanName('Ștefan-Ion'), 'Ștefan-Ion');
  for (const bad of ['', '   ', '...', 'x'.repeat(25), '<b>x</b>', 'a\u202Eb', 'a\u200Bb', 5, null]) assert.equal(cleanName(bad), null);
});

test('after signing in, only pages on this site', () => {
  for (const ok of ['/', '/upload', '/profile/details', '/s/abc?x=1']) assert.equal(safeNext(ok), ok);
  for (const bad of ['//evil.example', '/\\evil.example', '/x\\y', '/\t/evil.example', '/\n/evil.example', '/.//evil.example', '/a/..//evil.example', 'https://evil.example', 'javascript:alert(1)', 'upload', '', ' /upload', '/api/auth/logout', '/signin', '/../api/x', '/' + 'x'.repeat(300), null, undefined, 5, ['/upload']]) assert.equal(safeNext(bad), '/', String(bad));
});

test('cropping keeps between 0.2 and 30 seconds', () => {
  assert.deepEqual([wholeOrFirstPart(5), wholeOrFirstPart(30.3), wholeOrFirstPart(72)], [{ start: 0, end: 5 }, { start: 0, end: 30.3 }, { start: 0, end: 30 }]);
  assert.deepEqual([isCropped({ start: 0, end: 5 }, 5), isCropped({ start: 0.1, end: 5 }, 5), isCropped({ start: 0, end: 4 }, 5)], [false, true, true]);
  assert.deepEqual(moveEdge({ start: 0, end: 30 }, 'start', 20, 72), { start: 20, end: 30 });
  assert.deepEqual(moveEdge({ start: 0, end: 30 }, 'end', 50, 72), { start: 20, end: 50 });
  assert.deepEqual(moveEdge({ start: 40, end: 60 }, 'start', 10, 72), { start: 10, end: 40 });
  assert.deepEqual(moveEdge({ start: 0, end: 5 }, 'start', 99, 5), { start: 4.8, end: 5 });
  assert.deepEqual(moveEdge({ start: 2, end: 5 }, 'end', -1, 5), { start: 0, end: 0.2 });
  for (let i = 0; i < 2000; i++) {
    const seconds = 0.3 + Math.random() * 100;
    let c = wholeOrFirstPart(seconds);
    for (let k = 0; k < 5; k++) c = moveEdge(c, Math.random() < 0.5 ? 'start' : 'end', Math.random() * seconds * 1.4 - 5, seconds);
    assert.ok(c.start >= 0 && c.end <= seconds + 0.001 && c.end - c.start >= 0.198 && c.end - c.start <= 30.501, JSON.stringify({ c, seconds }));
  }
});
test('crops from an upload are checked', () => {
  assert.equal(parseCrop(null, null), null);
  assert.deepEqual(parseCrop('1.5', '31.5'), { start: 1.5, end: 31.5 });
  assert.deepEqual(parseCrop('0.1', '30.4'), { start: 0.1, end: 30.4 });
  for (const [a, b] of [['0', '31'], ['5', '5'], ['5', '4'], ['-1', '3'], ['0', null], [null, '3'], ['a', '3'], ['0', 'Infinity'], ['0', '1e1'], ['0', '0.1'], ['0:end=9', '3'], ['0', '3,volume=9'], ['', '']]) assert.equal(parseCrop(a, b), 'invalid', `${a} ${b}`);
});
test('wav', () => {
  const b = Buffer.from(wav([new Float32Array([0, 1, -1, 2]), new Float32Array([0.5, 0, 0, -2])], 32000));
  assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16) + b.toString('latin1', 36, 40), 'RIFFWAVEfmt data');
  assert.deepEqual([b.length, b.readUInt32LE(4), b.readUInt16LE(22), b.readUInt32LE(24), b.readUInt32LE(40)], [60, 52, 2, 32000, 16]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => b.readInt16LE(44 + i * 2)), [0, 16384, 32767, 0, -32767, 0, 32767, -32767]);
  assert.ok(44 + 30.5 * 32000 * 4 < 4 * 1024 * 1024);
});
test('titles', () => {
  assert.equal(cleanTitle('  Wrong \n house '), 'Wrong house');
  for (const bad of ['', '   ', 'x'.repeat(81), 5, null, undefined]) assert.equal(cleanTitle(bad), null);
});

test('loudness', () => {
  const log = 'I: -70.0 LUFS\n  Integrated loudness:\n    I:         -19.8 LUFS\n  Sample peak:\n    Peak:      -11.7 dBFS\n';
  assert.deepEqual(parseLevel(log), { loudness: -19.8, peak: -11.7 });
  assert.equal(parseLevel('I: nan LUFS'), null);
  assert.equal(parseLevel('I: -70.0 LUFS Peak: -inf dBFS'), null); // silence
  assert.equal(gainFor({ loudness: -19.8, peak: -11.7 }), 3.8);
  assert.equal(gainFor({ loudness: -6, peak: 0 }), -10);
  assert.equal(gainFor({ loudness: -40, peak: -30 }), 12);
  assert.equal(gainFor({ loudness: -25, peak: 0 }), 2.5); // a clap
  assert.equal(gainFor({ loudness: -70, peak: -20 }), 0);
  assert.equal(gainFor(null), 0);
});

test('effects', () => {
  const data = Float32Array.from([1, 2, 3]);
  assert.deepEqual([...reversed(data)], [3, 2, 1]);
  assert.deepEqual([...data], [1, 2, 3]); // the sound itself stays
  const click = new Float32Array(1000); click[0] = 1;
  const out = echoed(click, 1000);
  assert.equal(out.length, 2600);
  assert.equal(out[0], 1);
  assert.ok(Math.abs(out[220] - 0.45) < 1e-6 && Math.abs(out[440] - 0.2025) < 1e-6);
  assert.equal(out[2599], 0);
});
