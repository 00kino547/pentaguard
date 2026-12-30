const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Collection, ChannelType } = require("discord.js");
const { JsonStore } = require("../src/utils/store");
const { loadSlashCommands, loadPrefixedCommands } = require("../src/utils/commandLoader");
const config = require("../src/utils/config");
const visuals = require("../src/utils/visuals");
const badShared = require("../commands/slash_bad/_shared");

const ROOT = path.join(__dirname, "..");
const quietLogger = { info() {}, warn() {}, error() {}, debug() {}, log() {} };

function avatarUrl() { return "https://cdn.discordapp.com/embed/avatars/0.png"; }

function makeUser(id, bot = false) {
  return {
    id: String(id),
    bot,
    tag: `user${id}#0001`,
    username: `user${id}`,
    createdAt: new Date(Date.now() - 86400000 * 30),
    createdTimestamp: Date.now() - 86400000 * 30,
    displayAvatarURL: avatarUrl,
    avatarURL: avatarUrl,
    send: async () => ({ id: "dmsent", delete: async () => {} }),
  };
}

function makeRole(id, guildId) {
  const role = {
    id: String(id),
    name: `rol-${id}`,
    position: id === guildId ? 0 : 5,
    editable: true,
    managed: false,
    mentionable: true,
    hoist: false,
    color: 0x3498db,
    hexColor: "#3498db",
    permissions: { has: () => true, bitfield: 1n, toArray: () => [] },
    members: new Collection(),
    createdAt: new Date(),
    createdTimestamp: Date.now(),
    toString: () => `<@&${id}>`,
    delete: async () => {},
    edit: async () => role,
    setPermissions: async () => role,
    setName: async () => role,
  };
  return role;
}

function makeMessage(id) {
  return {
    id,
    content: "mensaje de prueba",
    author: makeUser("u-other"),
    createdTimestamp: Date.now(),
    deletable: true,
    pinnable: true,
    pinned: false,
    attachments: new Collection(),
    embeds: [],
    delete: async () => {},
    pin: async () => {},
    edit: async () => {},
  };
}

function makeChannel(id, type, guild) {
  const ch = {
    id: String(id),
    name: `canal-${id}`,
    type,
    topic: "tema inicial",
    nsfw: false,
    rateLimitPerUser: 0,
    position: 1,
    parentId: null,
    manageable: true,
    deletable: true,
    editable: true,
    viewable: true,
    guild,
    members: new Collection(),
    permissionOverwrites: {
      cache: new Collection(),
      edit: async () => ch,
      set: async () => ch,
      delete: async () => ch,
    },
    messages: {
      cache: new Collection([["m1", makeMessage("m1")]]),
      fetch: async (arg) => {
        if (typeof arg === "object" && arg !== null) return new Collection([["m1", makeMessage("m1")]]);
        return makeMessage(String(arg || "m1"));
      },
      delete: async () => {},
    },
    bulkDelete: async (n) => {
      const c = new Collection();
      for (let i = 0; i < (Number(n) || 1); i++) c.set(`d${i}`, makeMessage(`d${i}`));
      return c;
    },
    permissionsFor: () => ({ has: () => true, missing: () => [], bitfield: 1n }),
    send: async (payload) => ({ id: "sent1", ...(typeof payload === "object" ? payload : { content: payload }), edit: async () => {}, delete: async () => {} }),
    delete: async () => ch,
    edit: async () => ch,
    setName: async () => ch,
    setTopic: async () => ch,
    setRateLimitPerUser: async () => ch,
    setParent: async () => ch,
    lockPermissions: async () => ch,
    createInvite: async () => ({ code: "abc123", url: "https://discord.gg/abc123", uses: 0 }),
    fetchInvites: async () => new Collection(),
    invites: new Collection(),
    toString: () => `<#${id}>`,
  };
  return ch;
}

function makeMember(user, guild, highestPos = 2) {
  const r1 = makeRole("r1", guild.id);
  r1.position = highestPos;
  const m = {
    id: user.id,
    user,
    nickname: null,
    guild,
    roles: {
      cache: new Collection([["r1", r1]]),
      highest: r1,
      add: async () => m,
      remove: async () => m,
    },
    permissions: { has: () => true, missing: () => [], bitfield: 1n },
    manageable: true,
    bannable: true,
    kickable: true,
    moderatable: true,
    joinedAt: new Date(Date.now() - 86400000 * 5),
    joinedTimestamp: Date.now() - 86400000 * 5,
    premiumSince: null,
    voice: { channelId: null, mute: false, deaf: false },
    displayColor: 0x123456,
    presence: { status: "online" },
    timeout: async () => m,
    disableCommunicationUntil: async () => m,
    ban: async () => m,
    kick: async () => m,
    setNickname: async () => m,
    toString: () => `<@${user.id}>`,
  };
  return m;
}

function makeGuild(client) {
  const g = {
    id: `g-${Math.random().toString(36).slice(2, 10)}`,
    name: "Servidor Prueba",
    description: "desc",
    iconURL: avatarUrl,
    bannerURL: () => null,
    splashURL: () => null,
    ownerId: "u-owner",
    memberCount: 42,
    createdAt: new Date(Date.now() - 86400000 * 100),
    createdTimestamp: Date.now() - 86400000 * 100,
    verificationLevel: 1,
    premiumTier: 1,
    premiumSubscriptionCount: 2,
    features: [],
    rulesChannelId: "c-text",
    systemChannelId: "c-text",
    afkChannelId: null,
    preferredLocale: "es-ES",
    mfaLevel: 0,
    explicitContentFilter: 1,
    defaultMessageNotifications: 0,
    vanityURLCode: null,
    nsfwLevel: 0,
    client,
    setName: async () => g,
    setIcon: async () => g,
    edit: async () => g,
    fetchAuditLogs: async () => ({ entries: new Collection() }),
    fetchOwner: async () => g.members.cache.get("u-owner"),
    fetchInvites: async () => new Collection(),
  };
  const cText = makeChannel("c-text", ChannelType.GuildText, g);
  const cVoice = makeChannel("c-voice", ChannelType.GuildVoice, g);
  const cCat = makeChannel("c-cat", ChannelType.GuildCategory, g);
  g.channels = {
    cache: new Collection([[cText.id, cText], [cVoice.id, cVoice], [cCat.id, cCat]]),
    create: async (opts) => makeChannel("c-created", opts && opts.type != null ? opts.type : ChannelType.GuildText, g),
    fetch: async (id) => g.channels.cache.get(String(id)) || cText,
  };
  g.roles = {
    cache: new Collection(),
    create: async () => makeRole("r-new", g.id),
    fetch: async (id) => g.roles.cache.get(String(id)) || g.roles.cache.get("r1"),
    everyone: makeRole(g.id, g.id),
  };
  g.roles.cache.set("r1", makeRole("r1", g.id));
  g.roles.cache.set(g.id, g.roles.everyone);

  g.members = {
    cache: new Collection(),
    me: makeMember(makeUser("bot1", true), g, 50),
    fetch: async (id) => {
      if (id == null || typeof id === "object") return g.members.cache;
      return g.members.cache.get(String(id)) || makeMember(makeUser(id), g, 2);
    },
    ban: async () => ({}),
    unban: async () => makeUser("u-unban"),
  };
  g.members.cache.set("u-admin", makeMember(makeUser("u-admin"), g, 10));
  g.members.cache.set("u-target", makeMember(makeUser("u-target"), g, 2));
  g.members.cache.set("u-owner", makeMember(makeUser("u-owner"), g, 20));
  g.members.cache.set("bot1", g.members.me);

  g.bans = {
    cache: new Collection(),
    fetch: async (arg) => {
      if (arg === undefined) return new Collection([["u-ban1", { user: makeUser("u-ban1"), reason: "x" }]]);
      if (typeof arg === "object" && (arg.user || arg.userId || arg.id)) {
        return { user: arg.user || makeUser(arg.userId || arg.id), reason: "x" };
      }
      if (typeof arg === "object") return new Collection([["u-ban1", { user: makeUser("u-ban1"), reason: "x" }]]);
      return { user: makeUser(arg), reason: "x" };
    },
    create: async () => ({}),
    remove: async () => ({}),
  };
  g.invites = { fetch: async () => new Collection() };
  g.emojis = { cache: new Collection() };
  g.stickers = { cache: new Collection() };

  client.guilds.cache.set(g.id, g);
  client.channels.cache = g.channels.cache;
  return g;
}

function stringDefault(name) {
  const map = {
    accion: "nuke",
    nombre: "nuevo",
    name: "nuevo",
    texto: "hola mundo",
    mensaje: "mensaje prueba",
    message: "mensaje prueba",
    razon: "motivo prueba",
    reason: "motivo prueba",
    apodo: "apodo nuevo",
    duracion: "10m",
    tiempo: "10m",
    id: "123456789012345678",
    canal: "c-text",
    rol: "r1",
    query: "hola",
    pregunta: "pregunta de prueba",
    opcion1: "si",
    opcion2: "no",
    codigo: "abc123",
  };
  return map[name] || "valor";
}

function buildCtx(command, source, subcommand, args, sharedStore) {
  const guild = makeGuild(sharedClient());
  const replies = [];
  const opts = new Map();
  for (const opt of command.options || []) {
    if (opt.type === 1 || opt.type === 2) continue;
    opts.set(opt.name, opt);
  }
  if (subcommand) {
    const subDef = (command.options || []).find((o) => o.name === subcommand);
    for (const o of (subDef && subDef.options) || []) opts.set(o.name, o);
  }
  const findOpt = (name) => opts.get(name);
  const user = guild.members.cache.get("u-admin").user;
  const member = guild.members.cache.get("u-admin");
  const targetUser = guild.members.cache.get("u-target").user;
  const targetMember = guild.members.cache.get("u-target");
  const role = guild.roles.cache.get("r1");
  const channel = guild.channels.cache.get("c-text");
  const client = guild.client;

  const ctx = {
    source,
    config: { ...config, ownerSet: new Set(["u-admin"]), safeMode: false, disableBadCommands: false },
    logger: quietLogger,
    store: sharedStore,
    queue: { size: () => 0, concurrency: 2, minIntervalMs: 100, add: async (fn) => fn() },
    guild,
    channel,
    user,
    member,
    client,
    message: source === "prefix"
      ? { ...makeMessage("m-invoke"), channel, guild, member, author: user, delete: async () => {} }
      : undefined,
    t: (k) => k,
    isOwner: true,
    getOption: (name) => {
      const o = findOpt(name);
      if (!o) return undefined;
      switch (o.type) {
        case 6: return targetUser;
        case 7:
        case 8: return role;
        case 5: return false;
        case 4: return o.min_value != null ? o.min_value : 5;
        case 10: return 5.5;
        case 3: return stringDefault(name);
        default: return stringDefault(name);
      }
    },
    getString: (name) => stringDefault(name),
    getInteger: (name) => {
      const o = findOpt(name);
      if (o && o.min_value != null) return o.min_value;
      return 5;
    },
    getBoolean: () => false,
    getUserOption: () => targetUser,
    getMemberOption: () => targetMember,
    getRoleOption: () => role,
    getChannelOption: () => channel,
    getSubcommand: () => subcommand || null,
    args: args || ["u-target", "motivo"],
    reply: async (payload) => {
      replies.push(typeof payload === "string" ? { content: payload } : payload);
      return { id: "r-sent" };
    },
    replySafe: async (payload) => ctx.reply(payload),
    safeDelete: async () => {},
    defer: async () => null,
    silentStart: async () => true,
    silentFinish: async () => {},
    deleteReply: async () => {},
    runBadPrefix: async () => false,
    safeCommands: new Map(),
    badCommands: new Map(),
    slashCommands: new Map(),
    inviteTracker: { statsForUser: () => ({ uses: 0, joins: 0, leaves: 0 }), getStats: () => ({}) },
  };
  return { ctx, replies };
}

let sharedStoreInstance = null;
let sharedClientInstance = null;
function sharedStore() {
  if (!sharedStoreInstance) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-embeds-shared-"));
    sharedStoreInstance = new JsonStore({ dir, fileName: "db.json", saveDelayMs: 10_000 });
    process.once("exit", () => {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    });
  }
  return sharedStoreInstance;
}
function sharedClient() {
  if (!sharedClientInstance) {
    sharedClientInstance = {
      user: { id: "bot1", tag: "PentaGuard#0001", displayAvatarURL: avatarUrl },
      channels: { cache: new Collection() },
      guilds: { cache: new Collection() },
      users: { cache: new Collection() },
      ws: { ping: 25 },
      uptime: 65000,
      readyAt: new Date(),
    };
  }
  return sharedClientInstance;
}

function embedJson(e) {
  return typeof e.toJSON === "function" ? e.toJSON() : e;
}

function assertRichEmbed(e, label) {
  const j = embedJson(e);
  assert.equal(typeof j.color, "number", `${label}: embed sin color`);
  assert.ok(j.author && j.author.name, `${label}: embed sin author de marca`);
  assert.ok(j.title || j.description || (j.fields && j.fields.length), `${label}: embed vacio`);
  assert.ok(j.thumbnail || j.image, `${label}: embed sin thumbnail ni imagen`);
  assert.ok(j.image && j.image.url, `${label}: embed sin banner/imagen principal`);
  assert.ok(j.footer && j.footer.text && j.footer.text.includes(visuals.versionText()), `${label}: footer sin AssemblyVer`);
}

function checkReplies(label, replies, { allowRawSay = false } = {}) {
  for (const r of replies) {
    assert.ok(r && typeof r === "object", `${label}: reply vacio`);
    if (!Array.isArray(r.embeds) || r.embeds.length === 0) {
      if (allowRawSay && typeof r.content === "string") continue;
      assert.fail(`${label}: reply sin embeds -> ${JSON.stringify(r).slice(0, 120)}`);
    }
    for (const e of r.embeds) assertRichEmbed(e, label);
  }
}

test("visuals builders incluyen banner, thumbnail, autor y footer con version", () => {
  const ctx = { guild: { id: "g1", name: "Guild" }, user: { id: "u1", tag: "u#1" } };
  const samples = [
    visuals.info(ctx, "Titulo", "Desc"),
    visuals.success(ctx, "OK", "Hecho"),
    visuals.action(ctx, { title: "Ban", target: "@u", reason: "spam", caseId: "c1" }),
    visuals.deny(ctx, "Denegado", "Sin permiso"),
    visuals.fail(ctx, "Error", "Fallo"),
    visuals.dm(ctx, "Aviso", "Texto"),
    visuals.payload(visuals.makeEmbed(ctx, { title: "Directo", description: "cuerpo" })),
  ];
  for (const p of samples) {
    assert.ok(Array.isArray(p.embeds) && p.embeds.length === 1);
    const j = embedJson(p.embeds[0]);
    assertRichEmbed(j, j.title);
    assert.equal(j.image.url, visuals.BRAND.bannerUrl);
  }
});

test("slash_bad progress y finish envian embeds completos", async () => {
  const sent = [];
  const ctx = {
    commandName: "bad_demo",
    guild: { id: "g1", name: "Guild" },
    user: { id: "u1", tag: "admin#0001" },
    logger: quietLogger,
    reply: async (p) => { sent.push(p); return p; },
  };
  await badShared.progress(ctx, "Progreso", "Trabajando", [{ name: "Objetivo", value: "10", inline: true }]);
  await badShared.finish(ctx, "Listo", { fields: [{ name: "Creados", value: "10", inline: true }] });
  assert.equal(sent.length, 2);
  for (const p of sent) {
    assert.equal(p.embeds.length, 1);
    assertRichEmbed(p.embeds[0], "bad shared");
  }
  const finishJson = embedJson(sent[1].embeds[0]);
  const names = finishJson.fields.map((f) => f.name);
  for (const expected of ["Creados", "Comando"]) {
    assert.ok(names.includes(expected), `falta field ${expected}`);
  }
  assert.ok(names.some((n) => /Estado|Status/i.test(n)));
});

test("todos los slash safe responden con embeds ricos en cada subcomando", async () => {
  const { commands } = loadSlashCommands(path.join(ROOT, "commands/slash"));
  assert.ok(commands.size >= 60);
  let runs = 0;
  for (const [name, cmd] of commands) {
    const subs = (cmd.options || []).filter((o) => o.type === 1).map((o) => o.name);
    const variants = subs.length ? subs.map((s) => [s, []]) : [[null, ["u-target", "motivo"]]];
    for (const [sub, args] of variants) {
      const { ctx, replies } = buildCtx(cmd, "slash", sub, args, sharedStore());
      if (name === "unban") ctx.getString = (opt) => (opt === "id" ? "123456789012345678" : "perdon");
      await cmd.execute(ctx);
      checkReplies(`${name}${sub ? `/${sub}` : ""}`, replies, { allowRawSay: name === "say" });
      runs += 1;
    }
  }
  assert.ok(runs >= 60, `se esperaban >=60 ejecuciones slash, fueron ${runs}`);
});

test("todos los prefix safe responden con embeds ricos", async () => {
  const prefix = loadPrefixedCommands(path.join(ROOT, "commands/prefix"), { category: "safe", prefixType: "safe" });
  const seen = new Set();
  let runs = 0;
  for (const cmd of prefix.values()) {
    if (seen.has(cmd.name)) continue;
    seen.add(cmd.name);
    const { ctx, replies } = buildCtx(cmd, "prefix", null, ["u-target", "motivo"], sharedStore());
    if (cmd.name === "unban") ctx.args = ["123456789012345678", "perdon"];
    else if (cmd.name === "purge") ctx.args = ["5"];
    else if (cmd.name === "slowmode") ctx.args = ["5"];
    else if (cmd.name === "role") ctx.args = ["u-target", "r1"];
    else if (cmd.name === "case" || cmd.name === "reason") ctx.args = ["1", "nueva razon"];
    await cmd.execute(ctx);
    checkReplies(`prefix:${cmd.name}`, replies, { allowRawSay: cmd.name === "say" });
    runs += 1;
  }
  assert.ok(runs >= 20, `se esperaban >=20 prefix unicos, fueron ${runs}`);
});

test("slash_bad ejecutables sin timers largos responden con embeds ricos", async () => {
  const { commands } = loadSlashCommands(path.join(ROOT, "commands/slash_bad"));
  const skip = new Set(["bad_silentfuck", "bad_off", "bad_fuck", "bad_nuke", "bad_start", "bad_dmall", "bad_dmspam", "bad_createrol", "bad_spam"]);
  for (const [name, cmd] of commands) {
    if (skip.has(name)) continue;
    const { ctx, replies } = buildCtx(cmd, "slash_bad", null, [], sharedStore());
    await cmd.execute(ctx);
    checkReplies(name, replies);
  }
});

test("comandos slash_bad con trabajo masivo usan finish() con embed en su respuesta final", () => {
  for (const file of ["bad_fuck.js", "bad_nuke.js", "bad_start.js", "bad_dmall.js", "bad_dmspam.js", "bad_off.js", "bad_createrol.js", "bad_spam.js"]) {
    const src = fs.readFileSync(path.join(ROOT, "commands", "slash_bad", file), "utf8");
    assert.ok(/finish\(|ackPayload\(/.test(src), `${file} debe responder con finish() o ackPayload() (embeds)`);
    assert.ok(!/ctx\.reply\(\s*['"`]/.test(src), `${file} no debe responder texto plano`);
  }
});
