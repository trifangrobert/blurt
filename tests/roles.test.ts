import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canUpload, DEV_ID, roleFor, safePicture } from '../src/lib/roles.ts';

test('only the configured GitHub account is admin', () => {
  assert.equal(roleFor('github:42', '42', false, null), 'admin');
  assert.equal(roleFor('google:42', '42', false, null), 'none');
  assert.equal(roleFor('github:421', '42', false, 'uploader'), 'uploader');
  assert.equal(roleFor('github:', '', false, null), 'none');
  assert.equal(roleFor('github:undefined', undefined, false, null), 'none');
});
test('the admin cannot be demoted by the database', () => assert.equal(roleFor('github:42', '42', false, 'declined'), 'admin'));
test('the local login needs to be enabled', () => {
  assert.equal(roleFor(DEV_ID, '42', true, null), 'admin');
  assert.equal(roleFor(DEV_ID, '42', false, 'uploader'), 'none');
});
test('who can upload', () => assert.deepEqual((['admin', 'uploader', 'pending', 'declined', 'none'] as const).map(canUpload), [true, true, false, false, false]));
test('pictures only from the sign-in providers', () => {
  assert.ok(safePicture('https://lh3.googleusercontent.com/a/x'));
  assert.ok(safePicture('https://avatars.githubusercontent.com/u/1?v=4'));
  for (const bad of ['http://lh3.googleusercontent.com/a', 'https://evil.example/a', 'https://googleusercontent.com.evil.example/a', 'javascript:alert(1)', null]) assert.equal(safePicture(bad), null);
});
