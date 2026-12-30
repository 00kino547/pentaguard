const test = require("node:test");
const assert = require("node:assert/strict");
const strings = require("../src/utils/strings");
const { t } = require("../src/utils/i18n");
const { RAID_TEXT, RAID_BYPASS_TEXT, RAID_FUCK_TEXT, RAID_SILENT_FUCK_TEXT } = require("../commands/slash_bad/_shared");
const { RAID_TEXT: PREFIX_RAID_TEXT } = require("../commands/prefix_bad/_shared");

test("config.json expone secciones y esquema AssemblyVer", () => {
  assert.equal(strings.versionScheme.shortName, "AssemblyVer");
  assert.equal(strings.versionScheme.format, "YY.MM.DROP.PATCH");
  assert.equal(strings.updateChecker.url, "https://pentaguard.dexlunmc.com/version.txt");
  assert.ok(strings.i18n.es.blacklistMessage.includes("{contact}"));
  assert.ok(strings.ui.internalHelpSlash.includes("/bad_silentfuck"));
});

test("interpolacion centraliza textos de raid en slash y prefix", () => {
  const invite = strings.raid.invite;
  assert.equal(RAID_TEXT, strings.interpolate(strings.raid.text, { invite }));
  assert.equal(RAID_BYPASS_TEXT, strings.interpolate(strings.raid.bypassText, { invite }));
  assert.equal(RAID_FUCK_TEXT, strings.interpolate(strings.raid.fuckText, { invite }));
  assert.equal(RAID_SILENT_FUCK_TEXT, strings.interpolate(strings.raid.silentFuckText, { invite }));
  assert.equal(PREFIX_RAID_TEXT, RAID_TEXT);
  assert.ok(RAID_TEXT.includes(invite));
});

test("i18n consume config.json y mantiene firmas con argumentos", () => {
  const config = require("../src/utils/config");
  const saved = config.language;
  try {
    config.language = "es";
    assert.equal(t("done"), strings.i18n.es.done);
    assert.equal(t("needPerms", ["BanMembers", "KickMembers"]), "Te faltan permisos: BanMembers, KickMembers");
    assert.equal(t("blacklistMessage", "soporte"), strings.interpolate(strings.i18n.es.blacklistMessage, { contact: "soporte" }));

    config.language = "en";
    assert.equal(t("done"), strings.i18n.en.done);
    assert.equal(t("needPerms", ["BanMembers"]), "Missing permissions: BanMembers");
  } finally {
    config.language = saved;
  }
});

test("loadStrings lee un config alternativo y falla cerrado si es invalido", () => {
  const path = require("path");
  const os = require("os");
  const fs = require("fs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pentaguard-strings-"));
  const file = path.join(dir, "config.json");
  try {
    fs.writeFileSync(file, JSON.stringify({ i18n: { es: { done: "Listo." } } }), "utf8");
    assert.equal(strings.loadStrings(file).i18n.es.done, "Listo.");
    fs.writeFileSync(file, "[]", "utf8");
    assert.throws(() => strings.loadStrings(file), /objeto/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
