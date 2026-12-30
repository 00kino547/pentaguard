const test = require("node:test");
const assert = require("node:assert/strict");
const { attemptRemoval, scanGuild, startBlacklistEnforcer } = require("../src/utils/blacklistEnforcer");
const { createBlacklistManager } = require("../src/utils/blacklist");

const silentLogger = { warn() {}, info() {}, debug() {}, error() {} };
const ID = "1340359954615504936";

function fakeBlacklist(...ids) {
  const set = new Set(ids);
  return { isBlacklisted: (id) => set.has(String(id)) };
}

test("attemptRemoval banea con razon y registra auditoria", async () => {
  const bans = [];
  const audit = [];
  const store = { addAudit: (guild, entry) => audit.push({ guild, ...entry }) };
  const member = {
    id: ID,
    user: { tag: "target#0001" },
    bannable: true,
    ban: async (opts) => { bans.push(opts); },
  };
  const result = await attemptRemoval({
    member,
    guild: { id: "g1" },
    userId: ID,
    logger: silentLogger,
    reason: "Blacklisted del bot",
    store,
  });

  assert.deepEqual(result, { removed: true, action: "ban" });
  assert.equal(bans.length, 1);
  assert.equal(bans[0].reason, "Blacklisted del bot");
  assert.equal(audit.length, 1);
  assert.equal(audit[0].type, "blacklist_remove");
});

test("attemptRemoval recurre a kick si ban falla por permisos", async () => {
  const kicks = [];
  const member = {
    id: ID,
    bannable: true,
    ban: async () => { throw new Error("Missing Permissions"); },
    kickable: true,
    kick: async (reason) => { kicks.push(reason); },
  };
  const result = await attemptRemoval({
    member,
    guild: { id: "g1" },
    userId: ID,
    logger: silentLogger,
    reason: "Blacklisted del bot",
  });
  assert.deepEqual(result, { removed: true, action: "kick" });
  assert.deepEqual(kicks, ["Blacklisted del bot"]);
});

test("scanGuild escanea miembros y expulsa solo blacklisteados (nunca owners)", async () => {
  const removed = [];
  const members = [
    { id: ID, bannable: true, ban: async () => { removed.push(ID); } },
    { id: "999999999999999999", bannable: true, ban: async () => { removed.push("999999999999999999"); } },
  ];
  const guild = {
    id: "g1",
    members: { cache: new Map(members.map((m) => [m.id, m])) },
  };
  const result = await scanGuild({
    guild,
    blacklist: fakeBlacklist(ID, "999999999999999999"),
    isOwner: (id) => id === "999999999999999999",
    logger: silentLogger,
  });

  assert.equal(result.scanned, 2);
  assert.equal(result.removed, 1);
  assert.deepEqual(removed, [ID]);
});

test("startBlacklistEnforcer reacciona a GuildMemberAdd y scanAll sin ruido info", async () => {
  const listeners = new Map();
  const bans = [];
  const infoLogs = [];
  const noisyLogger = { warn() {}, debug() {}, info: (msg) => infoLogs.push(msg) };
  const member = {
    id: ID,
    guild: { id: "g1" },
    bannable: true,
    ban: async () => { bans.push(ID); },
  };
  const client = {
    user: { id: "bot" },
    guilds: { cache: new Map([["g1", member.guild]]) },
    on: (event, fn) => listeners.set(event, fn),
    off: (event) => listeners.delete(event),
  };
  member.guild.members = { cache: new Map([[ID, member]]) };

  const enforcer = startBlacklistEnforcer({
    client,
    config: { blacklist: { autoEnforce: true }, ownerSet: new Set() },
    blacklist: fakeBlacklist(ID),
    logger: noisyLogger,
  });

  assert.equal(typeof listeners.get("guildMemberAdd"), "function");
  listeners.get("guildMemberAdd")(member);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(bans, [ID]);

  bans.length = 0;
  member.ban = async () => { bans.push(ID); };
  const summary = await enforcer.scanAll({ force: false });
  assert.equal(summary.guilds, 1);
  assert.equal(summary.failedGuilds, 0);
  assert.deepEqual(bans, [ID]);
  assert.deepEqual(infoLogs, []);
  enforcer.stop();
});

test("createBlacklistManager con autoEnforce expulsa incluso en comando safe", async () => {
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pentaguard-auto-"));
  const file = path.join(dir, "blacklist.txt");
  fs.writeFileSync(file, `${ID}\n`, "utf8");
  try {
    const bl = createBlacklistManager({
      config: { blacklist: { remoteEnabled: false, file, banEnabled: false, autoEnforce: true } },
      logger: silentLogger,
    });
    let banned = 0;
    let kicked = 0;
    const ctx = {
      user: { id: ID },
      guild: { id: "g1" },
      member: {
        id: ID,
        bannable: false,
        kickable: true,
        kick: async () => { kicked += 1; },
      },
    };
    const res = await bl.enforce({ ctx, isBad: false });
    assert.equal(res.blocked, true);
    assert.equal(res.banned, true);
    assert.equal(banned, 0);
    assert.equal(kicked, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
