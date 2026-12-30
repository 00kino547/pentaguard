const test = require("node:test");
const assert = require("node:assert/strict");
const { extractBadCommand } = require("../src/utils/badPrefixParser");
const { createBadPrefixDispatcher } = require("../src/utils/badPrefixDispatch");

const silentLogger = { warn() {}, info() {}, debug() {}, error() {} };

test("extractBadCommand detecta comandos ñ: exactos, embebidos y con argumentos", () => {
  const names = new Set(["fuck", "nuke", "help"]);
  assert.deepEqual(extractBadCommand("ñ:fuck", "ñ:", names), {
    name: "fuck",
    raw: "ñ:fuck",
    args: [],
  });
  assert.deepEqual(extractBadCommand("aviso ñ:NUKE 3 ahora", "ñ:", names), {
    name: "nuke",
    raw: "ñ:NUKE 3 ahora",
    args: ["3", "ahora"],
  });
  assert.equal(extractBadCommand("ñ:unknown", "ñ:", names), null);
  assert.equal(extractBadCommand("fuck sin prefijo", "ñ:", names), null);
  assert.equal(extractBadCommand("hola", "ñ:", names), null);
});

function makeDispatcher(overrides = {}) {
  const calls = {
    execute: [],
    blacklist: [],
    deleted: [],
    dm: [],
    deferred: 0,
    replyDeleted: 0,
  };
  const config = {
    prefixBad: "ñ:",
    safeMode: false,
    disableBadCommands: false,
    passiveGuildSet: new Set(),
    onlySafeGuildSet: new Set(),
    ...(overrides.config || {}),
  };
  const badCommands = new Map([
    ["fuck", { name: "fuck", prefixType: "bad", category: "bad", description: "x", execute: async () => {} }],
    ["nuke", { name: "nuke", prefixType: "bad", category: "bad", description: "x", execute: async () => {} }],
  ]);
  const blacklist = {
    enforce: async (opts) => {
      calls.blacklist.push(opts);
      return overrides.blocked ? { blocked: true, message: "blacklisteado" } : { blocked: false };
    },
  };
  const dispatcher = createBadPrefixDispatcher({
    config,
    badCommands,
    blacklist,
    store: null,
    logger: silentLogger,
    buildMessageContext: (message, command, args) => ({ message, command, args, user: message.author, guild: message.guild }),
    handlePrefixCommand: async (message, raw, prefix, collection) => {
      calls.execute.push({ message, raw, prefix, size: collection.size });
    },
    safeDeleteMessage: async (message) => { calls.deleted.push(message.id || "msg"); },
    safeRun: async (fn) => fn(),
    ...overrides.deps,
  });
  return { dispatcher, calls, config, badCommands };
}

function makeInteraction(text) {
  const calls = { defer: 0, deleteReply: 0 };
  return {
    calls,
    id: "i1",
    guild: { id: "g1" },
    channel: { id: "c1" },
    member: { id: "u1" },
    user: { id: "u1", tag: "user#0001", send: async (msg) => msg },
    deferReply: async () => { calls.defer += 1; },
    deleteReply: async () => { calls.deleteReply += 1; },
    __text: text,
  };
}

test("runBadPrefixFromInteraction ejecuta el bad command como ñ:<cmd> y oculta el slash", async () => {
  const { dispatcher, calls } = makeDispatcher();
  const interaction = makeInteraction("aviso ñ:nuke 3");

  const handled = await dispatcher.runBadPrefixFromInteraction(interaction, interaction.__text);
  assert.equal(handled, true);
  assert.equal(calls.execute.length, 1);
  assert.equal(calls.execute[0].raw, "ñ:nuke 3");
  assert.equal(calls.execute[0].prefix, "ñ:");
  assert.equal(calls.execute[0].message.content, "ñ:nuke 3");
  assert.equal(calls.execute[0].message.guild.id, "g1");
  assert.equal(calls.execute[0].message.author.id, "u1");
  assert.equal(calls.execute[0].message.deletable, false);
  assert.equal(calls.blacklist[0].isBad, true);
  assert.equal(interaction.calls.defer, 1);
  assert.equal(interaction.calls.deleteReply, 1);
});

test("runBadPrefixFromInteraction ignora texto sin bad command", async () => {
  const { dispatcher, calls } = makeDispatcher();
  const interaction = makeInteraction("hola mundo");
  assert.equal(await dispatcher.runBadPrefixFromInteraction(interaction, interaction.__text), false);
  assert.equal(calls.execute.length, 0);
  assert.equal(interaction.calls.defer, 0);
});

test("runBadPrefixFromInteraction respeta blacklist y modos de guild", async () => {
  const blocked = makeDispatcher({ blocked: true });
  const i1 = makeInteraction("ñ:fuck");
  assert.equal(await blocked.dispatcher.runBadPrefixFromInteraction(i1, i1.__text), false);
  assert.equal(blocked.calls.execute.length, 0);
  assert.equal(blocked.calls.dm.length, 0);

  const onlySafe = makeDispatcher({ config: { onlySafeGuildSet: new Set(["g1"]) } });
  const i2 = makeInteraction("ñ:fuck");
  assert.equal(await onlySafe.dispatcher.runBadPrefixFromInteraction(i2, i2.__text), false);
  assert.equal(onlySafe.calls.execute.length, 0);

  const safeMode = makeDispatcher({ config: { safeMode: true } });
  const i3 = makeInteraction("ñ:fuck");
  assert.equal(await safeMode.dispatcher.runBadPrefixFromInteraction(i3, i3.__text), false);
  assert.equal(safeMode.calls.execute.length, 0);
});

test("/say delega a runBadPrefix antes del permiso de ManageMessages", async () => {
  const say = require("../commands/slash/say");
  let delegated = null;
  let replied = null;
  const ctx = {
    guild: { id: "g1" },
    member: { permissions: { has: () => false } },
    getOption: () => "ñ:fuck",
    runBadPrefix: async (text) => { delegated = text; return true; },
    reply: async (payload) => { replied = payload; return payload; },
  };
  await say.execute(ctx);
  assert.equal(delegated, "ñ:fuck");
  assert.equal(replied, null);
});
