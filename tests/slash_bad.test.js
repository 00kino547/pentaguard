const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { loadSlashCommands } = require("../src/utils/commandLoader");

test("slash_bad loads all destructive slash commands", () => {
  const dir = path.join(__dirname, "..", "commands", "slash_bad");
  const { commands, definitions } = loadSlashCommands(dir);

  assert.deepEqual(definitions.map((d) => d.name).sort(), [
    "bad_admin",
    "bad_bypass",
    "bad_createrol",
    "bad_deleterol",
    "bad_dmall",
    "bad_dmspam",
    "bad_dryrun",
    "bad_fuck",
    "bad_help",
    "bad_massnick",
    "bad_nuke",
    "bad_off",
    "bad_server",
    "bad_silentfuck",
    "bad_spam",
    "bad_start",
  ]);

  assert.equal(commands.size, 16);
  for (const command of commands.values()) {
    assert.equal(command.category, "bad");
    assert.equal(command.prefixType, "bad");
    assert.equal(typeof command.execute, "function");
  }
});

test("safe slash and bad slash names do not collide", () => {
  const safe = loadSlashCommands(path.join(__dirname, "..", "commands", "slash"));
  const bad = loadSlashCommands(path.join(__dirname, "..", "commands", "slash_bad"));

  const overlap = safe.definitions
    .map((d) => d.name)
    .filter((name) => bad.definitions.some((b) => b.name === name));

  assert.deepEqual(overlap, []);
});
