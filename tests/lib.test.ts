import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName } from '../src/lib/names.ts';
import { safeNext } from '../src/lib/next.ts';
import { parseRange } from '../src/lib/range.ts';
import { fold, matches, newLinkId, slugify } from '../src/lib/slug.ts';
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
