const test = require("node:test");
const assert = require("node:assert/strict");
const { Collection } = require("discord.js");
const { registerSlash, resolveSlashScope, dedupeDefinitions, definitionsMatch } = require("../src/utils/registerSlash");

function fakeLogger() {
  return { info() {}, warn() {}, error() {}, debug() {}, log() {} };
}

function fakeClient({ guildFound = true, globalFail = false, guildFail = false, existingGlobal = [] } = {}) {
  const calls = { global: [], guild: {} };
  const makeGuildApi = (id) => ({
    commands: {
      set: async (body) => {
        calls.guild[id] = calls.guild[id] || [];
        calls.guild[id].push(body);
        if (guildFail) throw new Error("guild down");
        return { size: body.length };
      },
    },
  });
  return {
    calls,
    application: {
      commands: {
        fetch: async () => new Collection(existingGlobal.map((d, i) => [String(i + 1), { ...d, type: d.type || 1 }])),
        set: async (body) => {
          calls.global.push(body);
          if (globalFail) throw new Error("global down");
          return { size: body.length };
        },
      },
    },
    guilds: {
      fetch: async (id) => {
        if (!guildFound) return null;
        return makeGuildApi(String(id));
      },
    },
  };
}

const SAMPLE = [
  { name: "ping", description: "ping" },
  { name: "bad_silentfuck", description: "Comando interno.", integration_types: [1], contexts: [0, 1, 2] },
];

test("modo instant por defecto con GUILD_ID: si global ya esta igual, solo limpia guild y no duplica", async () => {
  const client = fakeClient({ existingGlobal: SAMPLE });
  const result = await registerSlash({
    client,
    config: { guildId: "123" },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });

  assert.equal(result.scope, "instant");
  assert.equal(result.bridged, false);
  assert.equal(client.calls.global.length, 0, "no debe rehacer PUT global si ya esta sincronizado");
  assert.deepEqual(client.calls.guild["123"], [[]]);
  assert.deepEqual(result.failures, []);
});

test("modo instant con cambios en global crea puente temporal y luego lo retira dejando solo global", async () => {
  const client = fakeClient({ existingGlobal: [] });
  const result = await registerSlash({
    client,
    config: { guildId: "123", slashBridgeMs: 60_000 },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });

  assert.equal(result.scope, "instant");
  assert.equal(result.bridged, true);
  assert.deepEqual(client.calls.global[0], SAMPLE);
  assert.deepEqual(client.calls.guild["123"][0], [{ name: "ping", description: "ping" }]);
  assert.ok(result.cleanupTimer && typeof result.cleanup === "function");

  await result.cleanup();
  const guildCalls = client.calls.guild["123"];
  assert.equal(guildCalls.length, 2, "debe retirar el puente con set([])");
  assert.deepEqual(guildCalls[1], []);
});

test("modo guild explicito: sin duplicados y conserva user-install global", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "123", slashScope: "guild" },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });

  assert.equal(result.scope, "guild");
  assert.deepEqual(client.calls.global[0], [SAMPLE[1]]);
  assert.deepEqual(client.calls.guild["123"][0], [{ name: "ping", description: "ping" }]);
});

test("SLASH_SCOPE=global registra todo en global y limpia los slash de guild antiguos", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "123", slashScope: "global" },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });

  assert.equal(result.scope, "global");
  assert.deepEqual(client.calls.global[0], SAMPLE);
  assert.deepEqual(client.calls.guild["123"][0], []);
});

test("SLASH_SCOPE=both registra en ambos ambitos solo cuando se pide explicitamente", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "123", slashScope: "both" },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });
  assert.equal(result.scope, "both");
  assert.deepEqual(client.calls.global[0], SAMPLE);
  assert.deepEqual(client.calls.guild["123"][0], [{ name: "ping", description: "ping" }]);
});

test("modo guild admite varios guild IDs y limpia definiciones repetidas", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "111", slashGuildIds: ["111", "222", "111"], slashScope: "guild" },
    definitions: [
      { name: "ping", description: "a" },
      { name: "ping", description: "duplicado" },
      { name: "help", description: "help" },
    ],
    logger: fakeLogger(),
  });
  assert.deepEqual(result.failures, []);
  assert.deepEqual(client.calls.guild["111"][0].map((d) => d.name), ["ping", "help"]);
  assert.deepEqual(client.calls.guild["222"][0].map((d) => d.name), ["ping", "help"]);
  assert.deepEqual(client.calls.global[0], []);
  assert.equal(dedupeDefinitions([{ name: "a" }, { name: "A" }, { name: "b" }]).length, 2);
});

test("sin GUILD_ID modo instant/guild cae a global sin error", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "" },
    definitions: [{ name: "ping", description: "ping" }],
    logger: fakeLogger(),
  });
  assert.equal(result.scope, "global");
  assert.deepEqual(result.failures, []);
  assert.deepEqual(client.calls.global[0], [{ name: "ping", description: "ping" }]);
  assert.equal(resolveSlashScope({ guildId: "9" }).mode, "instant");
  assert.equal(resolveSlashScope({ guildId: "" }).mode, "global");
  assert.equal(resolveSlashScope({ guildId: "9", slashScope: "hybrid" }).mode, "instant");
  assert.equal(resolveSlashScope({ guildId: "9", slashScope: "global-only" }).mode, "global");
});

test("guild ausente en modo global limpieza no bloquea registro global", async () => {
  const client = fakeClient({ guildFound: false });
  const result = await registerSlash({
    client,
    config: { guildId: "999", slashScope: "global" },
    definitions: [{ name: "ping", description: "ping" }],
    logger: fakeLogger(),
  });
  assert.equal(client.calls.global.length, 1);
  assert.deepEqual(result.failures, ["guild:999"]);
});

test("guild ausente en modo instant con global OK no lanza error", async () => {
  const client = fakeClient({ guildFound: false, existingGlobal: [] });
  const result = await registerSlash({
    client,
    config: { guildId: "999", slashBridgeMs: 60_000 },
    definitions: SAMPLE,
    logger: fakeLogger(),
  });
  assert.equal(client.calls.global.length, 1);
  assert.deepEqual(result.failures, ["guild:999"]);
  await result.cleanup();
});

test("definitionsMatch ignora defaults de contexts de Discord pero detecta cambios reales", () => {
  const local = [{ name: "ping", description: "pong" }];
  const remoteCamel = new Collection([["1", { name: "ping", description: "pong", type: 1, contexts: [0, 1, 2], integrationTypes: [0] }]]);
  assert.equal(definitionsMatch(remoteCamel, local), true);
  assert.equal(definitionsMatch(remoteCamel, [{ name: "ping", description: "otra" }]), false);
});

test("si fallan todos los ambitos lanza error", async () => {
  const client = fakeClient({ globalFail: true, guildFail: true, guildFound: true });
  await assert.rejects(
    registerSlash({
      client,
      config: { guildId: "", slashScope: "global" },
      definitions: [{ name: "ping", description: "ping" }],
      logger: fakeLogger(),
    }),
    /No se pudo registrar slash commands/
  );
});
