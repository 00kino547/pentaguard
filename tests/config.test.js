const test = require("node:test");
const assert = require("node:assert/strict");

const CONFIG_PATH = require.resolve("../src/utils/config");

function loadConfigWithEnv(env) {
  const saved = {};
  for (const [key, value] of Object.entries(env)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  delete require.cache[CONFIG_PATH];
  const config = require(CONFIG_PATH);

  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  delete require.cache[CONFIG_PATH];

  return config;
}

test("ENABLE_BAD_SLASH_COMMANDS=true enables bad slash commands", () => {
  const config = loadConfigWithEnv({ ENABLE_BAD_SLASH_COMMANDS: "true" });
  assert.equal(config.enableBadSlashCommands, true);
});

test("ENABLE_BAD_SLASH_COMMANDS=false disables bad slash commands", () => {
  const config = loadConfigWithEnv({ ENABLE_BAD_SLASH_COMMANDS: "false" });
  assert.equal(config.enableBadSlashCommands, false);
});

test("SLASH_SCOPE, SLASH_GUILD_IDS y SLASH_BRIDGE_CLEANUP_MS se leen desde .env", () => {
  const config = loadConfigWithEnv({
    SLASH_SCOPE: "Instant",
    SLASH_GUILD_IDS: "123, 456 123",
    SLASH_BRIDGE_CLEANUP_MS: "8000",
  });
  assert.equal(config.slashScope, "instant");
  assert.deepEqual(config.slashGuildIds, ["123", "456"]);
  assert.equal(config.slashBridgeMs, 8000);
});

test("PASSIVE_GUILD_IDS builds passiveGuildSet", () => {
  const config = loadConfigWithEnv({ PASSIVE_GUILD_IDS: "123, 456" });
  assert.equal(config.passiveGuildSet.has("123"), true);
  assert.equal(config.passiveGuildSet.has("456"), true);
  assert.equal(config.passiveGuildSet.has("999"), false);
});

test("REPORT_CHANNEL_ID is not part of config", () => {
  const config = loadConfigWithEnv({ REPORT_CHANNEL_ID: "123" });
  assert.equal("reportChannelId" in config, false);
});

test("ONLY_SAFE_GUILD_IDS builds onlySafeGuildSet", () => {
  const config = loadConfigWithEnv({ ONLY_SAFE_GUILD_IDS: "111, 222" });
  assert.equal(config.onlySafeGuildSet.has("111"), true);
  assert.equal(config.onlySafeGuildSet.has("222"), true);
  assert.equal(config.onlySafeGuildSet.has("333"), false);
});
