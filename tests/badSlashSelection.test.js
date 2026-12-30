const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { loadBadSlash, isUserInstallCommand } = require("../src/utils/badSlashSelection");

const DIR = path.join(__dirname, "..", "commands", "slash_bad");

test("con ENABLE_BAD_SLASH_COMMANDS=false solo carga comandos user-install message-only", () => {
  const { commands, definitions } = loadBadSlash({ dir: DIR, badSlashEnabled: false });
  assert.deepEqual(definitions.map((d) => d.name), ["bad_silentfuck"]);
  assert.equal(commands.size, 1);
  assert.equal(isUserInstallCommand(commands.get("bad_silentfuck")), true);
  for (const def of definitions) {
    assert.deepEqual(def.integration_types, [1]);
    assert.deepEqual(def.contexts, [0, 1, 2]);
  }
});

test("con ENABLE_BAD_SLASH_COMMANDS=true carga todo sin duplicados", () => {
  const { commands, definitions } = loadBadSlash({ dir: DIR, badSlashEnabled: true });
  assert.equal(commands.size, 15);
  assert.equal(definitions.length, 15);
  assert.equal(new Set(definitions.map((d) => d.name)).size, 15);
  assert.ok(definitions.some((d) => d.name === "bad_silentfuck"));
  assert.ok(definitions.some((d) => d.name === "bad_nuke"));
});
