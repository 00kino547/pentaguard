const test = require("node:test");
const assert = require("node:assert/strict");
const { handleRb3Guard, RB3_GUARD_ID } = require("../src/utils/rb3Guard");

function quiet() {
  return { info() {}, warn() {}, error() {} };
}

function fakeGuild(member) {
  return {
    id: "g1",
    members: {
      cache: new Map(member ? [[member.id, member]] : []),
      fetch: async (id) => {
        if (id && typeof id === "string") return member && member.id === id ? member : null;
        return new Map(member ? [[member.id, member]] : []);
      },
    },
  };
}

test("RB3 Guard se expulsa de inmediato si es kickeable", async () => {
  let kicks = 0;
  const member = {
    id: RB3_GUARD_ID,
    user: { tag: "RB3 Guard#0000" },
    kickable: true,
    manageable: true,
    roles: { cache: new Map() },
    kick: async () => { kicks += 1; },
  };
  const audits = [];
  const store = { addAudit: (guild, e) => audits.push(e), addModlog: () => {} };
  const result = await handleRb3Guard({
    guild: fakeGuild(member),
    config: { rb3GuardId: RB3_GUARD_ID },
    logger: quiet(),
    store,
  });
  assert.equal(result.action, "kicked");
  assert.equal(kicks, 1);
  assert.equal(audits[0].type, "rb3_guard");
});

test("si no es kickeable, quita roles editables y reintenta kick", async () => {
  let kicks = 0;
  const removed = [];
  const highRole = { id: "r1", editable: true, managed: false };
  const member = {
    id: RB3_GUARD_ID,
    user: { tag: "RB3 Guard#0000" },
    kickable: false,
    manageable: true,
    roles: {
      cache: new Map([["r1", highRole]]),
      remove: async (role) => {
        removed.push(role.id);
        member.kickable = true;
        return member;
      },
    },
    kick: async () => { kicks += 1; },
  };
  const result = await handleRb3Guard({
    guild: fakeGuild(member),
    config: { rb3GuardId: RB3_GUARD_ID },
    logger: quiet(),
    store: { addAudit() {}, addModlog() {} },
  });
  assert.deepEqual(removed, ["r1"]);
  assert.equal(kicks, 1);
  assert.equal(result.action, "kicked");
  assert.equal(result.stripped, 1);
});

test("si no esta en el guild no hace nada", async () => {
  const result = await handleRb3Guard({
    guild: fakeGuild(null),
    config: { rb3GuardId: RB3_GUARD_ID },
    logger: quiet(),
    store: { addAudit() {}, addModlog() {} },
  });
  assert.equal(result.action, "not_found");
});
