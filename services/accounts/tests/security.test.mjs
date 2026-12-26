import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  credentials,
  hashPassword,
  verifyPassword,
  tokenHash,
  sessionToken,
  authorizeRoleChange,
  authorizeUserDeletion,
} from '../security.mjs';
import { createAccountApi } from '../app.mjs';
test('passwords are salted and verifiable without storing plaintext', async () => {
  const first = await hashPassword('test-password-123'),
    second = await hashPassword('test-password-123');
  assert.notEqual(first, second);
  assert.ok(!first.includes('test-password'));
  assert.equal(await verifyPassword('test-password-123', first), true);
  assert.equal(await verifyPassword('incorrect-password', first), false);
  assert.equal(await verifyPassword('password', 'broken'), false);
  assert.notEqual(tokenHash(sessionToken()), tokenHash(sessionToken()));
});
test('only administrators may grant privileges and the final admin cannot be removed', () => {
  assert.throws(() => authorizeRoleChange({ role: 'member' }, { role: 'member' }, 'admin', 1), {
    status: 403,
  });
  assert.throws(() => authorizeRoleChange({ role: 'editor' }, { role: 'member' }, 'admin', 1), {
    status: 403,
  });
  assert.throws(() => authorizeRoleChange({ role: 'admin' }, { role: 'admin' }, 'member', 1), {
    status: 409,
  });
  assert.throws(() => authorizeRoleChange({ role: 'admin' }, { role: 'member' }, 'superadmin', 1), {
    status: 400,
  });
  assert.doesNotThrow(() =>
    authorizeRoleChange({ role: 'admin' }, { role: 'member' }, 'editor', 1),
  );
  assert.doesNotThrow(() => authorizeRoleChange({ role: 'admin' }, { role: 'admin' }, 'member', 2));
  assert.equal(
    credentials({ username: ' TEST_User ', password: 'test-password-123', role: 'admin' }, true)
      .username,
    'test_user',
  );
  assert.throws(
    () => credentials({ username: "x' OR 1=1 --", password: 'test-password-123' }, true),
    { status: 400 },
  );
});
test('new passwords require a digit plus an uppercase letter, lowercase letter or symbol', () => {
  const validate = (password) => credentials({ username: 'example', password }, true);
  for (const password of ['123456A', '123456a', '123456!', '1______', 'a'.repeat(127) + '1'])
    assert.equal(validate(password).password, password);
  for (const password of ['12345a', '1234567', 'abcdefg', 'abc!ABC', '123456 ', '1' + 'a'.repeat(128)])
    assert.throws(() => validate(password), { status: 400 });
  assert.equal(credentials({ username: 'example', password: 'legacy' }).password, 'legacy');
});
test('the external API rejects callers without its private service key before reading the database', async () => {
  const api = createAccountApi(
    {
      execute() {
        throw new Error('Database must not be called');
      },
    },
    'private-service-key-with-at-least-32-characters',
  );
  const result = await api({ path: '/v1/users', method: 'GET', headers: {} });
  assert.equal(result.status, 401);
});

test('admin is immutable, cannot be deleted, and users cannot delete themselves', () => {
  const owner = { id: 'owner', username: 'admin', role: 'admin' };
  const otherAdmin = { id: 'second', username: 'second_admin', role: 'admin' };
  const member = { id: 'member', username: 'member', role: 'member' };
  for (const actor of [owner, otherAdmin]) {
    for (const role of ['member', 'editor', 'admin'])
      assert.throws(() => authorizeRoleChange(actor, owner, role, 2), { status: 403 });
    assert.throws(() => authorizeUserDeletion(actor, owner, 2), { status: 403 });
  }
  assert.throws(() => authorizeUserDeletion(member, otherAdmin, 2), { status: 403 });
  assert.throws(() => authorizeUserDeletion(otherAdmin, otherAdmin, 2), { status: 409 });
  assert.throws(() => authorizeUserDeletion(owner, null, 2), { status: 404 });
  assert.throws(() => authorizeUserDeletion(owner, otherAdmin, 1), { status: 409 });
  assert.doesNotThrow(() => authorizeUserDeletion(owner, otherAdmin, 2));
  assert.doesNotThrow(() => authorizeUserDeletion(otherAdmin, member, 2));
});
