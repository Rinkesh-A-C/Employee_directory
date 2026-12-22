import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminToken,
  hashPasscode,
  verifyAdminToken,
  verifyEnvPasscode,
  verifyPasscodeHash,
} from './admin-passcode';

test('scrypt passcode hashing verifies matching passcodes and rejects mismatches', () => {
  const hash = hashPasscode('my-secret-pass');
  assert.equal(verifyPasscodeHash('my-secret-pass', hash), true);
  assert.equal(verifyPasscodeHash('wrong-pass', hash), false);
  assert.equal(verifyPasscodeHash('my-secret-pass', 'malformed'), false);
});

test('verifyEnvPasscode uses constant-time comparison', () => {
  assert.equal(verifyEnvPasscode('alpha123', 'alpha123'), true);
  assert.equal(verifyEnvPasscode('alpha124', 'alpha123'), false);
  assert.equal(verifyEnvPasscode('', ''), false);
});

test('HMAC admin tokens validate within TTL and reject tampering or expiry', () => {
  const now = 1_700_000_000_000;
  const token = createAdminToken(now);
  assert.equal(verifyAdminToken(token, now + 1000), true);
  assert.equal(verifyAdminToken(token, now + 5 * 60 * 60 * 1000), false);
  assert.equal(verifyAdminToken(`${token}tamper`, now + 1000), false);
  assert.equal(verifyAdminToken('', now), false);
});
