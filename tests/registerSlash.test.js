const test = require("node:test");
const assert = require("node:assert/strict");
const { registerSlash } = require("../src/utils/registerSlash");

function fakeLogger() {
  return { info() {}, warn() {}, error() {} };
}

function fakeClient({ guildFound = true, globalFail = false, guildFail = false } = {}) {
  const calls = { global: [], guild: [] };
  return {
    calls,
    application: {
      commands: {
        set: async (body) => {
          calls.global.push(body);
          if (globalFail) throw new Error("global down");
          return { size: body.length };
        },
      },
    },
    guilds: {
      fetch: async () => {
        if (!guildFound) return null;
        return {
          commands: {
            set: async (body) => {
              calls.guild.push(body);
              if (guildFail) throw new Error("guild down");
              return { size: body.length };
            },
          },
        };
      },
    },
  };
}

test("registra global y guild con la misma definicion", async () => {
  const client = fakeClient();
  const definitions = [{ name: "ping", description: "ping" }];

  const result = await registerSlash({
    client,
    config: { guildId: "123" },
    definitions,
    logger: fakeLogger(),
  });

  assert.equal(client.calls.global.length, 1);
  assert.equal(client.calls.guild.length, 1);
  assert.deepEqual(client.calls.global[0], definitions);
  assert.deepEqual(client.calls.guild[0], definitions);
  assert.deepEqual(result.failures, []);
});

test("guild ausente no bloquea registro global", async () => {
  const client = fakeClient({ guildFound: false });
  const result = await registerSlash({
    client,
    config: { guildId: "999" },
    definitions: [{ name: "ping", description: "ping" }],
    logger: fakeLogger(),
  });

  assert.equal(client.calls.global.length, 1);
  assert.equal(client.calls.guild.length, 0);
  assert.deepEqual(result.failures, []);
});

test("fallo de guild no bloquea registro global", async () => {
  const client = fakeClient({ guildFail: true });
  const result = await registerSlash({
    client,
    config: { guildId: "123" },
    definitions: [{ name: "ping", description: "ping" }],
    logger: fakeLogger(),
  });

  assert.equal(client.calls.global.length, 1);
  assert.deepEqual(result.failures, ["guild"]);
});

test("sin GUILD_ID registra solo global sin error", async () => {
  const client = fakeClient();
  const result = await registerSlash({
    client,
    config: { guildId: "" },
    definitions: [{ name: "ping", description: "ping" }],
    logger: fakeLogger(),
  });

  assert.equal(client.calls.global.length, 1);
  assert.equal(client.calls.guild.length, 0);
  assert.deepEqual(result.failures, []);
});
