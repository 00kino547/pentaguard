const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { parseDuration, formatDurationMs } = require("../src/utils/duration");
const { JsonStore } = require("../src/utils/store");
const { loadSlashCommands } = require("../src/utils/commandLoader");
const visuals = require("../src/utils/visuals");

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-mod-"));
  return new JsonStore({ dir, fileName: "db.json", saveDelayMs: 1 });
}

test("duration parser accepts valid units and rejects invalid", () => {
  assert.equal(parseDuration("30s").ms, 30000);
  assert.equal(parseDuration("5m").ms, 300000);
  assert.equal(parseDuration("2h").ms, 7200000);
  assert.equal(parseDuration("1d").ms, 86400000);
  assert.equal(parseDuration("1w").ms, 604800000);
  assert.equal(parseDuration("1s", { minMs: 1000 }).ms, 1000);
  assert.equal(parseDuration("bogus").ok, false);
  assert.equal(parseDuration("10s", { minMs: 60000 }).ok, false);
  assert.equal(formatDurationMs(60000), "1m 0s");
});

test("store cases are incremental and editable", () => {
  const store = tmpStore();
  const a = store.addCase("g1", { type: "warn", userId: "u1", reason: "r1" });
  const b = store.addCase("g1", { type: "ban", userId: "u2", reason: "r2" });
  assert.equal(a.id, "0001");
  assert.equal(b.id, "0002");
  assert.equal(store.getCase("g1", 1).reason, "r1");
  const updated = store.updateCaseReason("g1", "0002", "new reason");
  assert.equal(updated.reason, "new reason");
  const list = store.listCases("g1", { userId: "u1" });
  assert.equal(list.length, 1);
  assert.equal(list[0].type, "warn");
});

test("visuals builds embed payloads with flags", () => {
  const payload = visuals.info({ guild: { name: "G", id: "1" } }, "Titulo", "Desc", { ephemeral: true });
  assert.equal(payload.flags, 64);
  assert.ok(Array.isArray(payload.embeds));
  assert.equal(payload.embeds[0].data.title, "Titulo");
  const publicPayload = visuals.info({ guild: null }, "T", "D");
  assert.ok(publicPayload.flags === 0 || publicPayload.flags === undefined);
});

test("slash commands include new moderation commands", () => {
  const dir = path.join(__dirname, "..", "commands", "slash");
  const { commands, definitions } = loadSlashCommands(dir);
  const names = definitions.map((d) => d.name);
  for (const expected of ["timeout","untimeout","mute","unmute","softban","banlist","unbanall","case","cases","reason","modstats","modlog","lockall","unlockall","nukechannel","roleinfo","roleadd","roleremove","createrole","deleterole","topic","channelinfo","serverstats","whois","permissions","automodconfig","automodwhitelist","massnick"]) {
    assert.ok(names.includes(expected), "falta " + expected);
  }
  assert.ok(commands.has("mute"));
  assert.ok(commands.has("unmute"));
});
