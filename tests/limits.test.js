const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { JsonStore } = require('../src/utils/store');
const { createCooldownManager, createRateLimiter } = require('../src/utils/limits');

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-store-'));
  return { dir, store: new JsonStore({ dir, fileName: 'db.json', saveDelayMs: 1 }) };
}

test('cooldown blocks then allows after expiry', () => {
  const { store } = tmpStore();
  const cooldowns = createCooldownManager(store);
  const t0 = 1000;
  const first = cooldowns.check('u1', 'ping', 3000, t0);
  assert.equal(first.ok, true);
  const second = cooldowns.check('u1', 'ping', 3000, t0 + 1000);
  assert.equal(second.ok, false);
  assert.equal(second.remainingMs, 2000);
  const third = cooldowns.check('u1', 'ping', 3000, t0 + 3001);
  assert.equal(third.ok, true);
});

test('rate limiter blocks after max within window', () => {
  const { store } = tmpStore();
  const rl = createRateLimiter(store, { windowMs: 10000, max: 2 });
  assert.equal(rl.check('u1', 1000).allowed, true);
  assert.equal(rl.check('u1', 2000).allowed, true);
  const blocked = rl.check('u1', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.resetInMs > 0);
});

test('store cleanup removes old entries', () => {
  const { store } = tmpStore();
  store.addWarning('g1', { userId: 'u1', reason: 'old', ts: 1000 });
  store.addWarning('g1', { userId: 'u1', reason: 'new', ts: 9000 });
  store.cleanup(2000, 10000);
  const warns = store.listWarnings('g1', 'u1');
  assert.deepEqual(warns.map(w => w.reason), ['new']);
});
