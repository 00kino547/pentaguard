const test = require("node:test");
const assert = require("node:assert/strict");
const { getGuildMode, badCommandAllowed } = require("../src/utils/guildModes");

function cfg(passive = [], onlySafe = []) {
  return { passiveGuildSet: new Set(passive), onlySafeGuildSet: new Set(onlySafe) };
}

test("pasivo permite solo ñ:help del bloque interno", () => {
  const config = cfg(["g1"]);
  assert.equal(getGuildMode({ id: "g1" }, config), "passive");
  assert.equal(badCommandAllowed({ id: "g1" }, config, { name: "help" }, "prefix"), true);
  assert.equal(badCommandAllowed({ id: "g1" }, config, { name: "nuke" }, "prefix"), false);
  assert.equal(badCommandAllowed({ id: "g1" }, config, { name: "bad_help" }, "slash"), false);
});

test("only-safe bloquea ñ:help y todo el bloque interno", () => {
  const config = cfg(["g1"], ["g1"]);
  assert.equal(getGuildMode({ id: "g1" }, config), "onlySafe");
  assert.equal(badCommandAllowed({ id: "g1" }, config, { name: "help" }, "prefix"), false);
  assert.equal(badCommandAllowed({ id: "g1" }, config, { name: "bad_help" }, "slash"), false);
});

test("guild normal permite todo el bloque interno", () => {
  const config = cfg(["g1"], ["g2"]);
  assert.equal(getGuildMode({ id: "g3" }, config), "full");
  assert.equal(badCommandAllowed({ id: "g3" }, config, { name: "nuke" }, "prefix"), true);
  assert.equal(badCommandAllowed({ id: "g3" }, config, { name: "bad_nuke" }, "slash"), true);
});
