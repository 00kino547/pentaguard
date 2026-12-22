const test = require('node:test');
const assert = require('node:assert/strict');
const { canUseCommand, isOwner } = require('../src/utils/guards');

test('owner check works', () => {
  assert.equal(typeof isOwner('123'), 'boolean');
});

test('guildOnly blocks DM', () => {
  const res = canUseCommand({ user: { id: '1' }, guild: null, member: null }, { guildOnly: true });
  assert.equal(res.ok, false);
});

test('ownerOnly blocks non-owner', () => {
  const res = canUseCommand({ user: { id: '999999999999999999' }, guild: {}, member: null }, { ownerOnly: true });
  assert.equal(res.ok, false);
});

test('bad commands ignore userPerms (solo ownerOnly aplica)', () => {
  const ctx = { user: { id: '999999999999999999' }, guild: {}, member: { permissions: { has: () => false } } };
  const res = canUseCommand(ctx, { category: 'bad', prefixType: 'bad', userPerms: ['MANAGE_GUILD'] });
  assert.equal(res.ok, true);
});
