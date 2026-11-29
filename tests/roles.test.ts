import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminIds, canUpload, DEV_ID, roleFor, safePicture } from '../src/lib/roles.ts';

const both = adminIds('42', ' 77 ');
test('only the configured accounts are admin', () => {
  assert.deepEqual(both, ['github:42', 'google:77']);
  assert.equal(roleFor('github:42', both, false, null), 'admin');
  assert.equal(roleFor('google:77', both, false, null), 'admin');
  for (const id of ['google:42', 'github:77', 'github:421', 'google:7', 'github:', 'google:']) assert.equal(roleFor(id, both, false, null), 'none');
});
test('missing or malformed settings make nobody admin', () => {
  assert.deepEqual(adminIds(undefined, ''), []);
  assert.deepEqual(adminIds('undefined', 'me@example.com'), []);
  assert.equal(roleFor('google:undefined', adminIds(undefined, undefined), false, null), 'none');
});
test('the admin cannot be demoted by the database', () => assert.equal(roleFor('google:77', both, false, 'declined'), 'admin'));
test('the local login needs to be enabled', () => {
  assert.equal(roleFor(DEV_ID, both, true, null), 'admin');
  assert.equal(roleFor(DEV_ID, both, false, 'uploader'), 'none');
});
test('who can upload', () => assert.deepEqual((['admin', 'uploader', 'pending', 'declined', 'none'] as const).map(canUpload), [true, true, false, false, false]));
test('pictures only from the sign-in providers', () => {
  assert.ok(safePicture('https://lh3.googleusercontent.com/a/x'));
  assert.ok(safePicture('https://avatars.githubusercontent.com/u/1?v=4'));
  for (const bad of ['http://lh3.googleusercontent.com/a', 'https://evil.example/a', 'https://googleusercontent.com.evil.example/a', 'javascript:alert(1)', null]) assert.equal(safePicture(bad), null);
});
