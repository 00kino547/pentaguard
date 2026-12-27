const test = require("node:test");
const assert = require("node:assert/strict");
const { getMembers, getMember, getUser, runBounded, safeRun, cachedFetch } = require("../src/utils/apiSafe");

const quiet = { info() {}, warn() {} };

test("getMembers usa cache solo cuando parece completa", async () => {
  let fetches = 0;
  const member = { id: "m1", user: { id: "m1" } };
  const guild = {
    id: "g1",
    memberCount: 1,
    members: {
      cache: new Map([["m1", member]]),
      fetch: async () => {
        fetches += 1;
        return new Map([["m1", member]]);
      },
    },
  };
  const result = await getMembers(guild, { logger: quiet });
  assert.deepEqual(result, [member]);
  assert.equal(fetches, 0);
});

test("getMembers fuerza fetch cuando la cache es parcial (fix dmall)", async () => {
  let fetches = 0;
  const cached = { id: "m1", user: { id: "m1" } };
  const fetched = { id: "m2", user: { id: "m2" } };
  const guild = {
    id: "g-partial",
    memberCount: 2,
    members: {
      cache: new Map([["m1", cached]]),
      fetch: async () => {
        fetches += 1;
        return new Map([["m1", cached], ["m2", fetched]]);
      },
    },
  };
  const result = await getMembers(guild, { logger: quiet });
  assert.equal(fetches, 1);
  assert.deepEqual(result.map((m) => m.id).sort(), ["m1", "m2"]);
});

test("getMembers deduplica fetches concurrentes y timeout no cuelga", async () => {
  let fetches = 0;
  const guild = {
    id: "g-dedupe",
    members: {
      cache: new Map(),
      fetch: () => {
        fetches += 1;
        return new Promise(() => {});
      },
    },
  };
  const [a, b] = await Promise.all([
    getMembers(guild, { logger: quiet, timeoutMs: 40 }),
    getMembers(guild, { logger: quiet, timeoutMs: 40 }),
  ]);
  assert.equal(fetches, 1);
  assert.deepEqual(a, []);
  assert.deepEqual(b, []);
});

test("getMember y getUser priorizan cache", async () => {
  const member = { id: "m1", user: { id: "m1", bot: false } };
  const user = { id: "u1", bot: false };
  const guild = {
    id: "g1",
    members: {
      cache: new Map([["m1", member]]),
      fetch: () => { throw new Error("no debio fetchear member"); },
    },
  };
  const client = {
    users: {
      cache: new Map([["u1", user]]),
      fetch: () => { throw new Error("no debio fetchear user"); },
    },
  };
  assert.equal(await getMember(guild, "m1", { logger: quiet }), member);
  assert.equal(await getUser(client, "u1", { logger: quiet }), user);
});

test("cachedFetch reutiliza la misma promesa en vuelo", async () => {
  let calls = 0;
  const loader = async () => {
    calls += 1;
    return "valor";
  };
  const [a, b] = await Promise.all([
    cachedFetch("k1", loader),
    cachedFetch("k1", loader),
  ]);
  assert.equal(calls, 1);
  assert.equal(a, "valor");
  assert.equal(b, "valor");
});

test("runBounded limita concurrencia y contabiliza errores", async () => {
  let active = 0;
  let peak = 0;
  const items = Array.from({ length: 10 }, (_, index) => index);
  const result = await runBounded(
    items,
    async (item) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active -= 1;
      if (item % 3 === 0) {
        const error = new Error("rate limited");
        error.code = 429;
        throw error;
      }
    },
    { logger: quiet, label: "test", concurrency: 2, gapMs: 0 }
  );
  assert.ok(peak <= 2, `concurrencia maxima fue ${peak}`);
  assert.equal(result.ok, 6);
  assert.equal(result.failed, 4);
  assert.equal(result.reasons["429"], 4);
  assert.equal(result.stoppedByTime, false);
});

test("safeRun devuelve null en timeout en vez de colgar", async () => {
  const result = await safeRun(() => new Promise(() => {}), {
    logger: quiet,
    label: "hang",
    timeoutMs: 30,
  });
  assert.equal(result, null);
});
