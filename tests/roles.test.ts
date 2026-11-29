import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminIds, canUpload, DEV_ID, isCurrentAccount, ownerIds, requestFor, roleFor, safePicture } from '../src/lib/roles.ts';

const admins = adminIds(' 77 ');
test('only the configured Google account is admin', () => {
  assert.deepEqual(admins, ['google:77']);
  assert.equal(roleFor('google:77', admins, false, null), 'admin');
  for (const id of ['github:77', 'google:7', 'google:770', 'google:', '77']) assert.equal(roleFor(id, admins, false, null), 'member');
});
test('old GitHub uploads stay the admin\'s, without any access', () => {
  assert.deepEqual(ownerIds('77', '42'), ['google:77', 'github:42']);
  assert.equal(roleFor('github:42', admins, false, null), 'member');
  assert.deepEqual(['google:1', DEV_ID, 'github:42', undefined, 5].map(isCurrentAccount), [true, true, false, false, false]);
});
test('missing or malformed settings make nobody admin', () => {
  assert.deepEqual([adminIds(undefined), adminIds(''), adminIds('me@example.com')], [[], [], []]);
  assert.equal(roleFor('google:undefined', adminIds(undefined), false, null), 'member');
});
test('the admin cannot be demoted by the database', () => assert.equal(roleFor('google:77', admins, false, 'declined'), 'admin'));
test('the local login needs to be enabled', () => {
  assert.equal(roleFor(DEV_ID, admins, true, null), 'admin');
  assert.equal(roleFor(DEV_ID, admins, false, 'uploader'), null);
});
test('who can upload', () => assert.deepEqual((['admin', 'uploader', 'member'] as const).map(canUpload), [true, true, false]));
test('an upload request is not a role', () => {
  for (const status of ['pending', 'declined', null] as const) {
    assert.equal(roleFor('google:1', admins, false, status), 'member');
    assert.equal(requestFor('member', status), status);
  }
  assert.equal(roleFor('google:1', admins, false, 'uploader'), 'uploader');
  assert.deepEqual([requestFor('uploader', 'uploader'), requestFor('admin', 'declined')], [null, null]);
});
test('pictures only from the sign-in providers', () => {
  assert.ok(safePicture('https://lh3.googleusercontent.com/a/x'));
  for (const bad of ['http://lh3.googleusercontent.com/a', 'https://evil.example/a', 'https://googleusercontent.com.evil.example/a', 'javascript:alert(1)', null]) assert.equal(safePicture(bad), null);
});
