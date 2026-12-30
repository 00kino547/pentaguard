const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { MessageFlags } = require("discord.js");
const { loadSlashCommands } = require("../src/utils/commandLoader");
const { registerSlash } = require("../src/utils/registerSlash");
const { RAID_SILENT_FUCK_TEXT } = require("../commands/slash_bad/_shared");

const DIR = path.join(__dirname, "..", "commands", "slash_bad");

test("bad_silentfuck se declara user-install, message-only y con contextos validos", () => {
  const { commands, definitions } = loadSlashCommands(DIR);
  const command = commands.get("bad_silentfuck");
  const definition = definitions.find((d) => d.name === "bad_silentfuck");

  assert.ok(command);
  assert.deepEqual(command.integrationTypes, [1]);
  assert.deepEqual(command.contexts, [0, 1, 2]);
  assert.equal(command.userInstallOnly, true);
  assert.equal(command.guildOnly, false);
  assert.equal(definition.description, "Comando interno.");
  assert.deepEqual(definition.integration_types, [1]);
  assert.deepEqual(definition.contexts, [0, 1, 2]);
  assert.equal(definition.dm_permission, undefined);
});

test("bad_silentfuck envia todos los mensajes publicos por followUp usando flags (sin ephemeral)", async () => {
  const { commands } = loadSlashCommands(DIR);
  const command = commands.get("bad_silentfuck");
  const sent = [];
  const deferredWith = [];
  let deletedReply = 0;

  const interaction = {
    deferred: false,
    replied: false,
    deferReply: async (opts) => { deferredWith.push(opts); },
    deleteReply: async () => { deletedReply += 1; },
    followUp: async (payload) => {
      sent.push(payload);
      return { id: `f${sent.length}` };
    },
  };
  const ctx = {
    interaction,
    guild: null,
    user: { id: "u1" },
    logger: { warn() {}, debug() {} },
    getInteger: () => 3,
    reply: async () => { throw new Error("ctx.reply no debe usarse"); },
  };

  const result = await command.execute(ctx);
  assert.equal(result.sent, 3);
  assert.equal(result.failed, 0);
  assert.equal(result.messageOnly, true);
  assert.equal(sent.length, 3);
  assert.equal(deletedReply, 1);
  assert.deepEqual(deferredWith, [{ flags: MessageFlags.Ephemeral }]);
  assert.equal(deferredWith[0].ephemeral, undefined);
  for (const payload of sent) {
    assert.equal(payload.content, RAID_SILENT_FUCK_TEXT);
    assert.equal(payload.flags, 0);
    assert.equal("ephemeral" in payload, false);
    assert.deepEqual(payload.allowedMentions, { parse: ["everyone"], repliedUser: false });
  }
});

test("bad_silentfuck limita a 5 mensajes (cap Discord de follow-ups en user-install)", async () => {
  const { commands } = loadSlashCommands(DIR);
  const command = commands.get("bad_silentfuck");
  const sent = [];
  const ctx = {
    interaction: {
      deferred: false,
      replied: false,
      deferReply: async () => {},
      deleteReply: async () => {},
      followUp: async (payload) => { sent.push(payload); return { id: String(sent.length) }; },
    },
    guild: { id: "g1" },
    user: { id: "u1" },
    logger: { warn() {}, debug() {} },
    getInteger: () => 10,
  };

  const result = await command.execute(ctx);
  assert.equal(result.sent, 5);
  assert.equal(sent.length, 5);
});

test("bad_silentfuck reintenta sin @everyone si faltan permisos de mencion", async () => {
  const { commands } = loadSlashCommands(DIR);
  const command = commands.get("bad_silentfuck");
  const sent = [];
  let attempt = 0;

  const ctx = {
    interaction: {
      deferred: false,
      replied: false,
      deferReply: async () => {},
      deleteReply: async () => {},
      followUp: async (payload) => {
        attempt += 1;
        if (attempt === 1) throw new Error("Missing Permissions: MentionEveryone");
        sent.push(payload);
        return { id: "f1" };
      },
    },
    guild: { id: "g1" },
    user: { id: "u1" },
    logger: { warn() {}, debug() {} },
    getInteger: () => 1,
  };

  const result = await command.execute(ctx);
  assert.equal(result.sent, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].content.includes("@everyone"), false);
  assert.equal(sent[0].flags, 0);
  assert.equal("ephemeral" in sent[0], false);
  assert.deepEqual(sent[0].allowedMentions, { parse: [], repliedUser: false });
});

test("modo guild: user-install queda solo en global y los normales solo en guild (sin duplicados)", async () => {
  const calls = { global: [], guild: [] };
  const client = {
    application: {
      commands: {
        set: async (body) => { calls.global.push(body); return { size: body.length }; },
      },
    },
    guilds: {
      fetch: async () => ({
        commands: {
          set: async (body) => { calls.guild.push(body); return { size: body.length }; },
        },
      }),
    },
  };

  const definitions = [
    { name: "ping", description: "ping" },
    { name: "bad_silentfuck", description: "Comando interno.", integration_types: [1], contexts: [0, 1, 2] },
  ];

  await registerSlash({ client, config: { guildId: "123", slashScope: "guild" }, definitions, logger: { info() {}, warn() {}, error() {} } });
  assert.equal(calls.global.length, 1);
  assert.deepEqual(calls.global[0], [definitions[1]]);
  assert.equal(calls.guild.length, 1);
  assert.deepEqual(calls.guild[0], [{ name: "ping", description: "ping" }]);
});

test("modo global: registro global conserva user-install y limpia comandos de guild", async () => {
  const calls = { global: [], guild: [] };
  const client = {
    application: {
      commands: {
        set: async (body) => { calls.global.push(body); return { size: body.length }; },
      },
    },
    guilds: {
      fetch: async () => ({
        commands: {
          set: async (body) => { calls.guild.push(body); return { size: body.length }; },
        },
      }),
    },
  };

  const definitions = [
    { name: "ping", description: "ping" },
    { name: "bad_silentfuck", description: "Comando interno.", integration_types: [1], contexts: [0, 1, 2] },
  ];

  await registerSlash({ client, config: { guildId: "123", slashScope: "global" }, definitions, logger: { info() {}, warn() {}, error() {} } });
  assert.equal(calls.global.length, 1);
  assert.deepEqual(calls.global[0], definitions);
  assert.equal(calls.guild.length, 1);
  assert.deepEqual(calls.guild[0], []);
});
