const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { loadSlashCommands } = require("../src/utils/commandLoader");
const { loadBadSlash } = require("../src/utils/badSlashSelection");
const { badCommandAllowed } = require("../src/utils/guildModes");

test("dryrun no es slash safe global y bad_dryrun solo se registra con bad slash habilitado", () => {
  const safe = loadSlashCommands(path.join(__dirname, "..", "commands", "slash"));
  assert.equal(safe.commands.has("dryrun"), false);
  assert.equal(safe.definitions.some((d) => d.name === "dryrun"), false);

  const dir = path.join(__dirname, "..", "commands", "slash_bad");
  const disabled = loadBadSlash({ dir, badSlashEnabled: false });
  assert.equal(disabled.commands.has("bad_dryrun"), false);
  assert.equal(disabled.definitions.some((d) => d.name === "bad_dryrun"), false);

  const enabled = loadBadSlash({ dir, badSlashEnabled: true });
  const cmd = enabled.commands.get("bad_dryrun");
  assert.ok(cmd);
  assert.equal(cmd.category, "bad");
  assert.equal(cmd.ownerOnly, true);
  assert.equal(cmd.description, "Comando interno.");
});

test("dryrun aparece como bad command en help interno menos para passive", () => {
  const help = require("../commands/prefix_bad/help");
  const normalText = help.buildHelpText("ñ:");
  assert.ok(normalText.includes("/bad_dryrun"));

  const passiveText = help.buildHelpText("ñ:", { passive: true });
  assert.ok(!passiveText.includes("/bad_dryrun"));
  assert.ok(passiveText.includes("/bad_nuke"));
});

test("bad_dryrun esta bloqueado en passive y onlySafe", () => {
  const config = {
    passiveGuildSet: new Set(["g-passive"]),
    onlySafeGuildSet: new Set(["g-onlysafe"]),
  };
  const cmd = { name: "bad_dryrun", category: "bad" };
  assert.equal(badCommandAllowed({ id: "g-passive" }, config, cmd, "slash"), false);
  assert.equal(badCommandAllowed({ id: "g-passive" }, config, cmd, "prefix"), false);
  assert.equal(badCommandAllowed({ id: "g-onlysafe" }, config, cmd, "slash"), false);
  assert.equal(badCommandAllowed({ id: "g-normal" }, config, cmd, "slash"), true);
});
