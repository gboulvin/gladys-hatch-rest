import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasCredentials, normalizeConfig } from '../src/config.js';

test('the config always has an email and a password string', () => {
  assert.deepEqual(
    { email: normalizeConfig().email, password: normalizeConfig().password },
    { email: '', password: '' },
  );
  assert.ok(!hasCredentials(normalizeConfig({ email: 'a@b.c' })));
});

test('the email is trimmed and the password kept as typed', () => {
  const config = normalizeConfig({ email: '  a@b.c ', password: ' pw ' });
  assert.equal(config.email, 'a@b.c');
  assert.equal(config.password, ' pw ');
  assert.ok(hasCredentials(config));
});
