const test = require("node:test");
const assert = require("node:assert/strict");
const { broadcastDm } = require("../src/utils/dmBroadcast");
const { parseArgs } = require("../commands/prefix_bad/dmspam");

function fakeGuild(sends = []) {
  const members = sends.map((entry, index) => ({
    id: `m${index}`,
    user: { bot: Boolean(entry.bot) },
    send: async (payload) => {
      if (entry.send) return entry.send(payload);
      if (entry.error) throw entry.error;
      entry.calls.push(payload.content);
      return payload;
    },
  }));
  return {
    id: "g1",
    members: {
      fetch: async () => new Map(members.map((m) => [m.id, m])),
    },
  };
}

const quiet = { info() {}, warn() {} };

test("dmall envia una vez por miembro no-bot", async () => {
  const sends = [{ calls: [] }, { calls: [] }, { calls: [], bot: true }];
  const res = await broadcastDm({
    guild: fakeGuild(sends),
    text: "hola",
    repeats: 1,
    logger: quiet,
    gapMs: 0,
  });
  assert.equal(res.sent, 2);
  assert.equal(res.failed, 0);
  assert.deepEqual(sends[0].calls, ["hola"]);
  assert.deepEqual(sends[1].calls, ["hola"]);
  assert.deepEqual(sends[2].calls, []);
});

test("dmspam respeta repeticiones y cuenta fallos", async () => {
  const error = new Error("Cannot send messages to this user");
  error.code = 50007;
  const sends = [{ calls: [] }, { calls: [], error }];
  const res = await broadcastDm({
    guild: fakeGuild(sends),
    text: "spam",
    repeats: 3,
    logger: quiet,
    gapMs: 0,
  });
  assert.equal(res.sent, 3);
  assert.equal(res.failed, 3);
  assert.equal(res.reasons["50007"], 3);
  assert.deepEqual(sends[0].calls, ["spam", "spam", "spam"]);
  assert.deepEqual(sends[1].calls, []);
});

test("dmspam parseArgs admite veces opcional y limita el maximo", () => {
  assert.deepEqual(parseArgs(["hola", "mundo"]), { repeats: 10, text: "hola mundo" });
  assert.deepEqual(parseArgs(["3", "hola", "mundo"]), { repeats: 3, text: "hola mundo" });
  assert.deepEqual(parseArgs(["999", "hola"]), { repeats: 20, text: "hola" });
});

test("broadcastDm no se queda colgado si members.fetch tarda", async () => {
  const guild = {
    id: "g2",
    members: { fetch: () => new Promise(() => {}) },
  };
  const res = await broadcastDm({
    guild,
    text: "hola",
    logger: quiet,
    gapMs: 0,
    fetchTimeoutMs: 30,
  });
  assert.equal(res.skipped, true);
  assert.match(res.reason, /no se pudieron obtener miembros/);
});

test("broadcastDm rechaza solapamientos en el mismo guild", async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const sends = [{
    calls: [],
    send: async (payload) => {
      await gate;
      sends[0].calls.push(payload.content);
      return payload;
    },
  }];
  const guild = fakeGuild(sends);

  const first = broadcastDm({
    guild,
    text: "uno",
    logger: quiet,
    gapMs: 0,
  });
  const second = await broadcastDm({
    guild,
    text: "dos",
    logger: quiet,
    gapMs: 0,
  });
  assert.equal(second.skipped, true);
  assert.equal(second.reason, "envio en curso");
  release();
  const res = await first;
  assert.equal(res.sent, 1);
  assert.deepEqual(sends[0].calls, ["uno"]);
});

test("broadcastDm fuerza fetch para no depender de cache parcial", async () => {
  let fetches = 0;
  const sends = [{ calls: [] }];
  const guild = fakeGuild(sends);
  const originalFetch = guild.members.fetch;
  guild.members.fetch = async () => {
    fetches += 1;
    return originalFetch();
  };
  guild.members.cache = new Map();
  guild.members.cache.set("stale", { id: "stale", user: { bot: false }, send: async () => { throw new Error("no debio usarse"); } });

  const res = await broadcastDm({
    guild,
    text: "fetch",
    logger: quiet,
    gapMs: 0,
  });
  assert.equal(fetches, 1);
  assert.equal(res.sent, 1);
  assert.deepEqual(sends[0].calls, ["fetch"]);
});
