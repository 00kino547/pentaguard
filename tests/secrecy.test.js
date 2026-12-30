const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { loadSlashCommands } = require("../src/utils/commandLoader");

function readSource(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

const PUBLIC_SOURCES = [
  "commands/prefix/help.js",
  "commands/slash/help.js",
  "commands/prefix/botinfo.js",
];

test("help publico no menciona comandos ocultos", () => {
  for (const file of PUBLIC_SOURCES) {
    const source = readSource(file);
    assert.doesNotMatch(source, /destructiv/i, file);
    assert.doesNotMatch(source, /bad_/i, file);
    assert.doesNotMatch(source, /prefixBad/i, file);
    assert.doesNotMatch(source, /seguros/i, file);
  }
});

test("descripciones slash ocultas son neutras", () => {
  const dir = path.join(__dirname, "..", "commands", "slash_bad");
  const { definitions } = loadSlashCommands(dir);
  assert.ok(definitions.length > 0);
  for (const definition of definitions) {
    assert.equal(definition.description, "Comando interno.");
  }
});

test("bad_help responde en privado al autor", () => {
  const source = readSource("commands/slash_bad/bad_help.js");
  assert.match(source, /flags:\s*MessageFlags\.Ephemeral/);
  assert.match(source, /ctx\.reply/);
  assert.doesNotMatch(source, /channel\.send|interaction\.channel/);
});
