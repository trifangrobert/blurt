import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRange } from '../src/lib/range.ts';
import { fold, slugify } from '../src/lib/slug.ts';
import { peaks } from '../src/lib/waveform.ts';

test('slugify', () => {
  assert.equal(slugify('You picked the wrong house, fool'), 'you-picked-the-wrong-house-fool');
  assert.equal(slugify("Ce faci, măi țărane? Don't"), 'ce-faci-mai-tarane-dont');
  assert.equal(slugify('../../etc'), 'etc');
  assert.equal(slugify('🔥'), 'sound');
});
test('search folding ignores accents and case', () => assert.ok(fold('Țăran').includes(fold('taran'))));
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
