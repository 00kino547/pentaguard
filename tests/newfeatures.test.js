const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JsonStore } = require("../src/utils/store");
const { loadSlashCommands } = require("../src/utils/commandLoader");
const { t } = require("../src/utils/i18n");

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-feat-"));
  return new JsonStore({ dir, fileName: "db.json", saveDelayMs: 1 });
}

test("new slash commands load without collisions", () => {
  const dir = path.join(__dirname, "..", "commands", "slash");
  const { commands, definitions } = loadSlashCommands(dir);
  const names = definitions.map((d) => d.name);

  for (const expected of [
    "backup", "restore", "ticket", "report", "poll", "remind", "temprole",
    "automod", "automodkeyword", "automodlist", "queue",
  ]) {
    assert.ok(names.includes(expected), `falta ${expected}`);
    assert.ok(commands.has(expected));
  }

  assert.equal(new Set(names).size, names.length);
  assert.equal(names.includes("audit"), false);
  assert.equal(names.includes("dryrun"), false);
  assert.equal(names.includes("setauditchannel"), false);
});

test("store persists backups, tickets, polls, reminders and temp roles", () => {
  const store = tmpStore();

  const backup = store.addBackup("g1", { channels: [], roles: [] });
  assert.ok(store.getBackup("g1", backup.id));

  const ticket = store.addTicket("g1", { channelId: "c1", userId: "u1", ts: Date.now() });
  assert.equal(store.getTicket("g1", "c1").id, ticket.id);
  assert.equal(store.closeTicket("g1", "c1", "u2").closed, true);

  store.addPoll("g1", { id: "p1", messageId: "m1", votes: {}, closed: false, ts: Date.now() });
  assert.ok(store.votePoll("g1", "p1", "u1", 0));
  assert.equal(store.getPoll("g1", "m1").votes.u1, 0);

  store.addReminder("g1", { id: "r1", userId: "u1", dueAt: Date.now(), done: false, ts: Date.now() });
  assert.equal(store.dueReminders().length, 1);

  store.addTempRole("g1", { id: "tr1", userId: "u1", roleId: "role1", until: Date.now(), done: false, ts: Date.now() });
  assert.equal(store.dueTempRoles().length, 1);

  store.setAutomod("g1", { enabled: true, keywords: ["spam"] });
  assert.deepEqual(store.getAutomod("g1").keywords, ["spam"]);

  assert.equal(store.getReportChannel("g1"), null);
  store.setReportChannel("g1", "report-1");
  assert.equal(store.getReportChannel("g1"), "report-1");
  assert.equal("setAuditChannel" in store, false);
});

test("i18n returns strings for es and en", () => {
  assert.match(t("done"), /\w+/);
  assert.match(t("ownerOnly"), /\w+/);
});
