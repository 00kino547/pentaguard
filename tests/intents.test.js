const test = require("node:test");
const assert = require("node:assert/strict");
const {
  detectEnabledPrivilegedIntents,
  disabledIntentsFromRequested,
  reportRequestedIntents,
  commandAvailability,
} = require("../src/utils/intents");

const REQUESTED = ["Guilds", "GuildMessages", "MessageContent", "GuildMembers", "DirectMessages"];

test("flags=2097152 detects MessageContent and GuildMembers as missing", () => {
  const enabled = detectEnabledPrivilegedIntents(2097152);
  assert.deepEqual(enabled, {
    GuildMembers: false,
    GuildPresences: false,
    MessageContent: false,
  });

  const missing = disabledIntentsFromRequested(REQUESTED, enabled);
  assert.deepEqual(missing, ["MessageContent", "GuildMembers"]);
});

test("limited intents flags count as enabled", () => {
  const flags = 2097152 | (1 << 19) | (1 << 15);
  const enabled = detectEnabledPrivilegedIntents(flags);
  assert.equal(enabled.MessageContent, true);
  assert.equal(enabled.GuildMembers, true);
  assert.equal(enabled.GuildPresences, false);
  assert.deepEqual(disabledIntentsFromRequested(REQUESTED, enabled), []);
});

test("full normal privileged flags count as enabled", () => {
  const flags = 2097152 | (1 << 18) | (1 << 14);
  const enabled = detectEnabledPrivilegedIntents(flags);
  assert.equal(enabled.MessageContent, true);
  assert.equal(enabled.GuildMembers, true);
  assert.deepEqual(disabledIntentsFromRequested(REQUESTED, enabled), []);
});

test("report marks exactly the two missing intents", () => {
  const enabled = detectEnabledPrivilegedIntents(2097152);
  const report = reportRequestedIntents(REQUESTED, enabled);
  const lines = report.split("\n");

  assert.ok(lines.includes("- MessageContent: NO habilitado en Developer Portal"));
  assert.ok(lines.includes("- GuildMembers: NO habilitado en Developer Portal"));
  assert.ok(lines.includes("- Guilds: OK (no privilegiado)"));
  assert.ok(lines.includes("- GuildMessages: OK (no privilegiado)"));
  assert.ok(lines.includes("- DirectMessages: OK (no privilegiado)"));
});

test("reduced intents availability report disables prefix commands", () => {
  const reduced = ["Guilds", "GuildMessages", "DirectMessages"];
  const { available, unavailable } = commandAvailability(reduced);

  assert.ok(available.some((line) => line.startsWith("Slash commands")));
  assert.ok(unavailable.some((line) => line.includes("Comandos por prefijo") && line.includes("MessageContent")));
  assert.ok(unavailable.some((line) => line.includes("GuildMembers")));
});

test("bad slash commands availability follows ENABLE_BAD_SLASH_COMMANDS", () => {
  const reduced = ["Guilds", "GuildMessages", "DirectMessages"];

  const enabled = commandAvailability(reduced, { badSlashEnabled: true });
  assert.ok(enabled.available.some((line) => line.includes("destructivos (/bad_*)") && line.includes("efimeras")));

  const disabled = commandAvailability(reduced, { badSlashEnabled: false });
  assert.ok(disabled.unavailable.some((line) => line.includes("destructivos (/bad_*)") && line.includes("deshabilitados")));
});
