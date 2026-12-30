const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { JsonStore } = require("../src/utils/store");
const {
  createInviteTracker,
  diffInviteMaps,
} = require("../src/utils/inviteTracker");
const { loadPrefixedCommands, loadSlashCommands } = require("../src/utils/commandLoader");
const { canUseCommand } = require("../src/utils/guards");
const { INTENTS_BY_NAME } = require("../src/utils/intents");

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-inv-"));
  return new JsonStore({ dir, fileName: "db.json", saveDelayMs: 1 });
}

function silentLogger() {
  return { info() {}, warn() {}, error() {}, debug() {} };
}

function makeInvite(code, uses, inviterId, inviterTag = "inviter") {
  return {
    code,
    uses,
    inviter: inviterId ? { id: inviterId, tag: inviterTag, username: inviterTag } : null,
    channel: { id: "c-general" },
  };
}

function makeGuild(id = "g1", initialInvites = []) {
  const guild = {
    id,
    name: "Test Guild",
    memberCount: 100,
    channels: { cache: new Map() },
    members: {
      cache: new Map(),
      me: {
        permissions: {
          has: () => true,
        },
      },
    },
    invites: {
      fetch: async () => {
        const col = new Map();
        for (const inv of guild._invites) col.set(inv.code, inv);
        return col;
      },
    },
    _invites: initialInvites.slice(),
  };
  return guild;
}

function makeMember(guild, userId, tag = "user") {
  return {
    id: userId,
    guild,
    user: { id: userId, tag, bot: false },
    toString() {
      return `<@${userId}>`;
    },
  };
}

function makeTrackerEnv(options = {}) {
  const store = tmpStore();
  const guild = makeGuild("g1", options.invites || []);
  const sentLogs = [];
  const fetchCalls = { count: 0 };
  const channel = {
    id: "c-logs",
    send: async (payload) => {
      sentLogs.push(payload);
      return { id: `m${sentLogs.length}` };
    },
  };
  guild.channels.cache.set(channel.id, channel);

  const tracker = createInviteTracker({
    store,
    logger: silentLogger(),
    coldDelayMs: options.coldDelayMs !== undefined ? options.coldDelayMs : 0,
    fetchInvites: async (g) => {
      fetchCalls.count += 1;
      if (options.failFetch) return null;
      return new Map(g._invites.map((i) => [i.code, { ...i }]));
    },
  });

  return { store, guild, tracker, sentLogs, fetchCalls, channel };
}

test("store: inviteTracker config y stats persisten y sobreviven cleanup", () => {
  const store = tmpStore();
  const cfg0 = store.getInviteTracker("g1");
  assert.equal(cfg0.enabled, false);
  assert.equal(cfg0.channelId, "");

  store.setInviteTracker("g1", { enabled: true, channelId: "c-logs" });
  assert.equal(store.getInviteTracker("g1").enabled, true);
  assert.equal(store.getInviteTracker("g1").channelId, "c-logs");

  store.recordInviteJoin("g1", { memberId: "m1", inviterId: "u1", inviterTag: "ana", code: "abc", ts: Date.now() });
  store.recordInviteJoin("g1", { memberId: "m2", inviterId: "u1", inviterTag: "ana", code: "abc", ts: Date.now() });
  const leave = store.recordInviteLeave("g1", "m1");
  assert.equal(leave.counted, true);
  assert.equal(leave.stats.uses, 2);
  assert.equal(leave.stats.leaves, 1);
  assert.equal(leave.stats.net, 1);

  // Segunda salida del mismo miembro no duplica bajas.
  const leaveAgain = store.recordInviteLeave("g1", "m1");
  assert.equal(leaveAgain.counted, false);
  assert.equal(store.getInviteStats("g1", "u1").leaves, 1);

  // Cleanup con todas las arrays vacías no borra el guild por inviteTracker.
  store.cleanup(1, Date.now() + 10_000);
  assert.equal(store.getInviteTracker("g1").enabled, true);
  assert.equal(store.getInviteStats("g1", "u1").uses, 2);
});

test("invite tracker desactivado: no trackea ni llama fetch", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("abc", 1, "u1")] });
  await env.tracker.onMemberAdd(makeMember(env.guild, "m1"));
  assert.equal(env.fetchCalls.count, 0);
  assert.equal(env.store.getInviteStats("g1", "u1").uses, 0);
  assert.equal(env.sentLogs.length, 0);
});

test("tracker activo: atribuye invite por diff de usos, guarda inviter y publica log", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("abc", 5, "u1", "ana"), makeInvite("xyz", 10, "u2", "leo")] });
  env.store.setInviteTracker("g1", { enabled: true, channelId: "c-logs" });
  await env.tracker.syncGuild(env.guild);

  env.guild._invites[0].uses = 6; // abc subió a 6
  const res = await env.tracker.onMemberAdd(makeMember(env.guild, "m100", "newbie"));

  assert.equal(res.reason, "invite");
  assert.equal(res.code, "abc");
  assert.equal(res.inviterId, "u1");
  assert.equal(env.store.getInviteStats("g1", "u1").uses, 1);
  assert.equal(env.store.getInviteStats("g1", "u2").uses, 0);
  assert.equal(env.store.getInvitedBy("g1", "m100").inviterId, "u1");
  assert.equal(env.sentLogs.length, 1);
  const embedJson = env.sentLogs[0].embeds[0].toJSON();
  assert.match(JSON.stringify(embedJson), /abc/);
  assert.match(JSON.stringify(embedJson), /u1/);

  // Salida del miembro: suma baja y publica log de salida.
  const leaveRes = await env.tracker.onMemberRemove(makeMember(env.guild, "m100", "newbie"));
  assert.equal(leaveRes.counted, true);
  assert.equal(env.store.getInviteStats("g1", "u1").net, 0);
  assert.equal(env.sentLogs.length, 2);
});

test("tracker serializa joins concurrentes en el mismo guild (sin doble atribución)", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("abc", 1, "u1"), makeInvite("xyz", 1, "u2")] });
  env.store.setInviteTracker("g1", { enabled: true });
  await env.tracker.syncGuild(env.guild);

  // Join 1 usa abc; join 2 usa xyz.
  const snapshots = [
    [makeInvite("abc", 1, "u1"), makeInvite("xyz", 1, "u2")],
    [makeInvite("abc", 2, "u1"), makeInvite("xyz", 1, "u2")],
    [makeInvite("abc", 2, "u1"), makeInvite("xyz", 2, "u2")],
  ];
  let step = 0;
  const custom = createInviteTracker({
    store: env.store,
    logger: silentLogger(),
    coldDelayMs: 0,
    fetchInvites: async () => {
      const snap = snapshots[Math.min(step++, snapshots.length - 1)];
      await new Promise((r) => setTimeout(r, 5));
      return new Map(snap.map((i) => [i.code, { ...i }]));
    },
  });

  await custom.syncGuild(env.guild);
  const [r1, r2] = await Promise.all([
    custom.onMemberAdd(makeMember(env.guild, "mA")),
    custom.onMemberAdd(makeMember(env.guild, "mB")),
  ]);
  assert.equal(r1.code, "abc");
  assert.equal(r2.code, "xyz");
  assert.equal(env.store.getInviteStats("g1", "u1").uses, 1);
  assert.equal(env.store.getInviteStats("g1", "u2").uses, 1);
});

test("cold start sin baseline: no atribuye usos históricos al primer join", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("popular", 500, "u1")] });
  env.store.setInviteTracker("g1", { enabled: true });
  // Sin syncGuild previo: cache está vacía, fetch devuelve 500 usos (ya incluye el join actual).
  const res = await env.tracker.onMemberAdd(makeMember(env.guild, "mCold"));
  assert.notEqual(res.reason, "invite");
  assert.equal(env.store.getInviteStats("g1", "u1").uses, 0);
});

test("vanity / origen desconocido no suma a ningún usuario y guarda código vanity", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("abc", 5, "u1")] });
  env.guild.vanityURLCode = "midiscord";
  env.store.setInviteTracker("g1", { enabled: true, channelId: "c-logs" });
  await env.tracker.syncGuild(env.guild);

  const res = await env.tracker.onMemberAdd(makeMember(env.guild, "mVanity"));
  assert.equal(res.reason, "vanity");
  assert.equal(res.code, "midiscord");
  assert.equal(res.inviterId, null);
  assert.equal(env.store.getInvitedBy("g1", "mVanity").code, "midiscord");
});

test("inviteCreate e inviteDelete mantienen la cache al día", async () => {
  const env = makeTrackerEnv({ invites: [] });
  env.store.setInviteTracker("g1", { enabled: true });
  await env.tracker.syncGuild(env.guild);

  env.tracker.onInviteCreate({ guildId: "g1", code: "new1", uses: 0, inviter: { id: "u9", tag: "zoe" } });
  env.guild._invites.push(makeInvite("new1", 1, "u9", "zoe"));
  const res = await env.tracker.onMemberAdd(makeMember(env.guild, "mNew"));
  assert.equal(res.code, "new1");
  assert.equal(res.inviterId, "u9");

  env.tracker.onInviteDelete({ guildId: "g1", code: "new1" });
  assert.equal(env.tracker._cache.get("g1").has("new1"), false);
});

test("fallo de fetch de invites no rompe ni borra baseline previa", async () => {
  const env = makeTrackerEnv({ invites: [makeInvite("abc", 3, "u1")] });
  env.store.setInviteTracker("g1", { enabled: true });
  await env.tracker.syncGuild(env.guild);

  const envFail = createInviteTracker({
    store: env.store,
    logger: silentLogger(),
    coldDelayMs: 0,
    fetchInvites: async () => null,
  });
  envFail._cache.set("g1", new Map([["abc", { code: "abc", uses: 3, inviterId: "u1" }]]));
  const res = await envFail.onMemberAdd(makeMember(env.guild, "mFail"));
  assert.equal(res.reason, "fetch_failed");
  assert.equal(env.store.getInvitedBy("g1", "mFail").reason, "fetch_failed");
});

test("diffInviteMaps calcula incrementos correctamente", () => {
  const before = new Map([["a", { code: "a", uses: 2 }], ["b", { code: "b", uses: 1 }]]);
  const after = new Map([["a", { code: "a", uses: 3 }], ["b", { code: "b", uses: 1 }], ["c", { code: "c", uses: 1 }]]);
  const changes = diffInviteMaps(before, after);
  assert.equal(changes.length, 2);
  assert.ok(changes.some((c) => c.code === "a" && c.delta === 1));
  assert.ok(changes.some((c) => c.code === "c" && c.delta === 1));
});

test("comandos safe invitetracker/invites: carga, permisos y visibilidad en modos guild", () => {
  const prefixDir = path.join(__dirname, "..", "commands", "prefix");
  const slashDir = path.join(__dirname, "..", "commands", "slash");
  const prefix = loadPrefixedCommands(prefixDir, { category: "safe", prefixType: "safe" });
  const slash = loadSlashCommands(slashDir);

  const invP = prefix.get("invites");
  const itP = prefix.get("invitetracker");
  assert.ok(invP && itP);
  assert.equal(invP.userPerms, undefined);
  assert.deepEqual(itP.userPerms, ["MANAGE_GUILD"]);
  assert.equal(invP.prefixType, "safe");
  assert.equal(itP.category, "safe");

  assert.ok(slash.commands.get("invites"));
  assert.ok(slash.commands.get("invitetracker"));
  const slashItDef = slash.definitions.find((d) => d.name === "invitetracker");
  assert.ok(slashItDef);
  assert.ok(Array.isArray(slashItDef.options) && slashItDef.options.some((o) => o.type === 1));
  assert.equal(slashItDef.dm_permission, undefined);

  // Permisos: miembro sin MANAGE_GUILD puede usar invites pero no invitetracker.
  const member = { permissions: { has: () => false } };
  const ctxInv = { user: { id: "123456789012345678" }, member, guild: { id: "g1" } };
  assert.equal(canUseCommand(ctxInv, invP).ok, true);
  assert.equal(canUseCommand(ctxInv, itP).ok, false);
  assert.equal(canUseCommand(ctxInv, slash.commands.get("invitetracker")).ok, false);

  const { PermissionFlagsBits } = require("discord.js");
  const manager = { permissions: { has: (perm) => perm === PermissionFlagsBits.ManageGuild } };
  assert.equal(canUseCommand({ ...ctxInv, member: manager }, itP).ok, true);

  // GuildInvites intent definido y no privilegiado.
  assert.ok(INTENTS_BY_NAME.GuildInvites);
  assert.equal(INTENTS_BY_NAME.GuildInvites.privileged, false);
});

test("prefijo !invitetracker on/channel/status/reset ejecuta config en store", async () => {
  const { store, guild, tracker, channel } = makeTrackerEnv();
  const prefix = loadPrefixedCommands(path.join(__dirname, "..", "commands", "prefix"), { category: "safe", prefixType: "safe" });
  const cmd = prefix.get("invitetracker");
  const replies = [];
  const audits = [];
  const origAddAudit = store.addAudit.bind(store);
  store.addAudit = (gid, entry) => { audits.push(entry); return origAddAudit(gid, entry); };

  function makeCtx(args) {
    return {
      guild,
      store,
      inviteTracker: tracker,
      config: { prefixSafe: "!" },
      args,
      user: { id: "u-admin", tag: "admin" },
      member: { permissions: { has: () => true } },
      message: { mentions: { channels: { first: () => (args[1] === "#logs" ? channel : null) } } },
      reply: async (content) => { replies.push(content); return content; },
    };
  }

  await cmd.execute(makeCtx(["on", "#logs"]));
  assert.equal(store.getInviteTracker("g1").enabled, true);
  assert.equal(store.getInviteTracker("g1").channelId, "c-logs");
  assert.equal(store.getInviteTracker("g1").enabled, true);

  await cmd.execute(makeCtx(["off"]));
  assert.equal(store.getInviteTracker("g1").enabled, false);

  await cmd.execute(makeCtx(["status"]));
  const last = replies.at(-1);
  const txt = typeof last === 'string' ? last : JSON.stringify(last);
  assert.match(txt, /Invite tracker|Configuracion|Configuraci?n/);

  await cmd.execute(makeCtx(["channel", "off"]));
  assert.equal(store.getInviteTracker("g1").channelId, "");

  store.recordInviteJoin("g1", { memberId: "m1", inviterId: "u1" });
  await cmd.execute(makeCtx(["reset"]));
  assert.equal(store.getInviteStats("g1", "u1").uses, 0);
  assert.ok(audits.length >= 3);
});

test("slash /invites y /invitetracker config/status responden correctamente", async () => {
  const { store, guild, tracker, channel } = makeTrackerEnv();
  const slash = loadSlashCommands(path.join(__dirname, "..", "commands", "slash"));
  const replies = [];

  const ctxInvites = {
    guild,
    store,
    user: { id: "u-self", tag: "self", username: "self" },
    getBoolean: () => false,
    getUserOption: () => null,
    reply: async (payload) => { replies.push(payload); return payload; },
  };
  await slash.commands.get("invites").execute(ctxInvites);
  assert.ok(replies[0].embeds[0]);

  const ctxConfig = {
    guild,
    store,
    inviteTracker: tracker,
    user: { id: "u-admin", tag: "admin" },
    member: { permissions: { has: () => true } },
    getSubcommand: () => "config",
    getBoolean: (name) => (name === "enabled" ? true : undefined),
    getChannelOption: () => channel,
    reply: async (payload) => { replies.push(payload); return payload; },
  };
  await slash.commands.get("invitetracker").execute(ctxConfig);
  assert.equal(store.getInviteTracker("g1").enabled, true);
  assert.equal(store.getInviteTracker("g1").channelId, "c-logs");
});

test("invite tracker es safe y trackea también en guilds passive y onlySafe", async () => {
  const prefix = loadPrefixedCommands(path.join(__dirname, "..", "commands", "prefix"), { category: "safe", prefixType: "safe" });
  const invP = prefix.get("invites");
  const itP = prefix.get("invitetracker");
  assert.notEqual(invP.category, "bad");
  assert.notEqual(itP.category, "bad");

  // En index.js el gate badCommandAllowed solo se aplica a prefixBad y category === "bad".
  const indexSrc = fs.readFileSync(path.join(__dirname, "..", "index.js"), "utf8");
  assert.match(indexSrc, /raw\.startsWith\(config\.prefixSafe\)\)\s*\{\s*await handlePrefixCommand\(message, raw, config\.prefixSafe, safeCommands\)/);
  assert.match(indexSrc, /command\.category === "bad" &&\s*!userInstallOnly &&\s*\(!badSlashEnabled \|\| !badCommandAllowed/);

  // Evento de entrada en un guild marcado como passive: trackea igual (no mira guildModes).
  const env = makeTrackerEnv({ invites: [makeInvite("passivecode", 1, "u1")] });
  env.guild.id = "111111111111111111";
  env.store.setInviteTracker(env.guild.id, { enabled: true });
  await env.tracker.syncGuild(env.guild);
  env.guild._invites[0].uses = 2;
  const res = await env.tracker.onMemberAdd(makeMember(env.guild, "mPassive"));
  assert.equal(res.code, "passivecode");
  assert.equal(env.store.getInviteStats(env.guild.id, "u1").uses, 1);
});
