const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createBlacklistManager, parseBlacklist } = require("../src/utils/blacklist");

function tmpFile(content = "") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-bl-"));
  const file = path.join(dir, "blacklist.txt");
  fs.writeFileSync(file, content, "utf8");
  return file;
}

test("parseBlacklist extrae solo IDs de usuario (17-20 digitos)", () => {
  const ids = parseBlacklist(`
    # comentario
    12345678901234567
    no-id
    1234567890123456
    123456789012345678901
    canal: 123456789012345678
    guild 223456789012345678 basura
    12345678901234567 duplicado
  `);
  assert.deepEqual(Array.from(ids).sort(), ["12345678901234567", "123456789012345678", "223456789012345678"]);
});

test("isBlacklisted rechaza IDs invalidos y acepta IDs exactos", () => {
  const file = tmpFile("123456789012345678\n");
  const bl = createBlacklistManager({
    config: { blacklist: { remoteEnabled: false, file } },
    logger: { warn() {}, info() {} },
  });
  assert.equal(bl.isBlacklisted("123456789012345678"), true);
  assert.equal(bl.isBlacklisted("223456789012345678"), false);
  assert.equal(bl.isBlacklisted("123"), false);
  assert.equal(bl.isBlacklisted(""), false);
  assert.equal(bl.isBlacklisted(null), false);
  assert.equal(bl.isBlacklisted("<@123456789012345678>"), false);
});

test("modo offline usa archivo local y no hace fetch", async () => {
  const file = tmpFile("123456789012345678\n");
  const originalFetch = global.fetch;
  let calls = 0;
  global.fetch = async () => { calls += 1; throw new Error("no debe llamarse"); };
  try {
    const bl = createBlacklistManager({
      config: { blacklist: { remoteEnabled: false, file, url: "https://example.test/a.txt" } },
      logger: { warn() {}, info() {} },
    });
    const res = await bl.refresh();
    assert.equal(calls, 0);
    assert.equal(res.source, "local");
    assert.equal(bl.isBlacklisted("123456789012345678"), true);
  } finally {
    global.fetch = originalFetch;
  }
});

test("modo remoto descarga, actualiza archivo local y usa fallback", async () => {
  const file = tmpFile("old");
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(url);
    if (url.includes("primary")) throw new Error("down");
    return { ok: true, text: async () => "11111111111111111\n22222222222222222\n" };
  };
  try {
    const bl = createBlacklistManager({
      config: { blacklist: { remoteEnabled: true, file, url: "https://primary.test/list.txt", fallbackUrl: "https://fallback.test/list.txt", timeoutMs: 1000, refreshMs: 60000 } },
      logger: { warn() {}, info() {} },
    });
    const res = await bl.refresh();
    assert.deepEqual(calls, ["https://primary.test/list.txt", "https://fallback.test/list.txt"]);
    assert.equal(res.ok, true);
    assert.equal(res.source, "https://fallback.test/list.txt");
    assert.equal(bl.isBlacklisted("11111111111111111"), true);
    const saved = fs.readFileSync(file, "utf8");
    assert.match(saved, /11111111111111111/);
  } finally {
    global.fetch = originalFetch;
  }
});

test("enforce bloquea comandos y no banea si ban desactivado", async () => {
  const file = tmpFile("123456789012345678\n");
  const bl = createBlacklistManager({
    config: { blacklist: { remoteEnabled: false, file, banEnabled: false, supportContact: "soporte.test" } },
    logger: { warn() {}, info() {} },
  });
  let banned = 0;
  const ctx = {
    user: { id: "123456789012345678" },
    guild: { id: "g1", members: { ban: async () => { banned += 1; } } },
    member: null,
  };
  const res = await bl.enforce({ ctx, isBad: false });
  assert.equal(res.blocked, true);
  assert.equal(res.banned, false);
  assert.match(res.message, /blacklist/i);
  assert.match(res.message, /soporte\.test/);
  assert.equal(banned, 0);
});

test("enforce banea en bad command aunque ban global este desactivado", async () => {
  const file = tmpFile("123456789012345678\n");
  const bl = createBlacklistManager({
    config: { blacklist: { remoteEnabled: false, file, banEnabled: false } },
    logger: { warn() {}, info() {} },
  });
  let banned = 0;
  const ctx = {
    user: { id: "123456789012345678" },
    guild: { id: "g1", members: { ban: async () => { banned += 1; return {}; } } },
    member: null,
  };
  const res = await bl.enforce({ ctx, isBad: true });
  assert.equal(res.blocked, true);
  assert.equal(res.banned, true);
  assert.equal(banned, 1);
});

test("enforce ignora IDs que no son el usuario", async () => {
  const file = tmpFile("999999999999999999\n");
  const bl = createBlacklistManager({
    config: { blacklist: { remoteEnabled: false, file, banEnabled: true } },
    logger: { warn() {}, info() {} },
  });
  let banned = 0;
  const ctx = {
    user: { id: "123456789012345678" },
    guild: { id: "g1", members: { ban: async () => { banned += 1; } } },
    member: null,
  };
  const res = await bl.enforce({ ctx, isBad: false });
  assert.equal(res.blocked, false);
  assert.equal(banned, 0);
});
