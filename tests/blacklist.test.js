const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  createBlacklistManager,
  parseBlacklist,
  computeHashes,
  parseGitHubUrl,
} = require("../src/utils/blacklist");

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
    assert.ok(Array.isArray(res.fallbackFrom));
    assert.equal(res.fallbackFrom.length, 1);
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

test("mensaje incluye Estás con tilde correcta", () => {
  const file = tmpFile("123456789012345678\n");
  const bl = createBlacklistManager({
    config: { blacklist: { remoteEnabled: false, file, supportContact: "soporte" } },
    logger: { warn() {}, info() {} },
  });
  assert.match(bl.message(), /Estás en la blacklist/);
  assert.match(bl.message(), /soporte/);
});

test("computeHashes normaliza saltos de línea y orden de IDs", () => {
  const a = computeHashes("123456789012345678\r\n987654321098765432\r\n");
  const b = computeHashes("123456789012345678\n987654321098765432\n");
  assert.equal(a.idsHash, b.idsHash);
  assert.equal(a.contentHash, b.contentHash); // solo cambian \r\n -> mismo hash de contenido

  const reordered = computeHashes("987654321098765432\n123456789012345678\n");
  assert.equal(reordered.idsHash, a.idsHash); // mismos IDs -> mismo hash efectivo
  assert.notEqual(reordered.contentHash, a.contentHash); // bytes difieren al reordenar

  const c = computeHashes("123456789012345678\n987654321098765432\n# extra comentario\n");
  assert.equal(c.idsHash, a.idsHash); // comentario no cambia IDs
  assert.notEqual(c.contentHash, a.contentHash);
});

test("parseGitHubUrl soporta raw/refs/heads, raw directo y blob", () => {
  assert.deepEqual(parseGitHubUrl("https://github.com/00kino547/pentaguard/raw/refs/heads/main/blacklist-global-bot.txt"), {
    owner: "00kino547", repo: "pentaguard", ref: "main", path: "blacklist-global-bot.txt",
  });
  assert.deepEqual(parseGitHubUrl("https://raw.githubusercontent.com/o/r/abc123/file.txt"), {
    owner: "o", repo: "r", ref: "abc123", path: "file.txt",
  });
  assert.deepEqual(parseGitHubUrl("https://github.com/o/r/blob/main/a/b.txt"), {
    owner: "o", repo: "r", ref: "main", path: "a/b.txt",
  });
  assert.equal(parseGitHubUrl("https://pentaguard.dexlunmc.com/blacklist-global-bot.txt"), null);
});

function mockResponse(body, opts = {}) {
  const status = opts.status || 200;
  const headersObj = opts.headers || {};
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headersObj[name.toLowerCase()] || null },
    text: async () => body,
  };
}

test("ETag 304: no re-descarga, no toca archivo y NO cuenta como fallo ni usa fallback", async () => {
  const file = tmpFile("999999999999999999\n");
  const mtimeBefore = fs.statSync(file).mtimeMs;
  const calls = [];
  let etagSeen = null;

  const fetchImpl = async (url, init) => {
    calls.push(url);
    etagSeen = (init.headers && (init.headers["if-none-match"] || init.headers["If-None-Match"])) || null;
    if (url.includes("fallback")) throw new Error("fallback no debería llamarse en 304");
    if (etagSeen === '"v1"') return mockResponse("", { status: 304 });
    return mockResponse("11111111111111111\n", { headers: { etag: '"v1"' } });
  };

  const cfg = {
    blacklist: {
      remoteEnabled: true,
      file,
      url: "https://primary.test/list.txt",
      fallbackUrl: "https://fallback.test/list.txt",
      timeoutMs: 1000,
      refreshMs: 60000,
    },
  };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });

  const r1 = await bl.refresh();
  assert.equal(r1.status, "updated");
  assert.equal(r1.hashMatch, false);
  assert.ok(fs.statSync(file).mtimeMs >= mtimeBefore);

  // Esperar un tick para detectar si reescribiera archivo.
  await new Promise((r) => setTimeout(r, 20));
  const mtimeAfterFirst = fs.statSync(file).mtimeMs;

  const r2 = await bl.refresh();
  assert.equal(etagSeen, '"v1"');
  assert.equal(r2.ok, true);
  assert.equal(r2.status, "not-modified");
  assert.equal(r2.unchanged, true);
  assert.equal(r2.hashMatch, true);
  assert.equal(r2.count, 1);
  assert.equal(bl.isBlacklisted("11111111111111111"), true);
  assert.equal(fs.statSync(file).mtimeMs, mtimeAfterFirst);
  assert.equal(calls.some((u) => u.includes("fallback")), false);
});

test("hash coincide en 200 sin ETag: marca hash-match y no reescribe archivo local", async () => {
  const file = tmpFile("old\n");
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return mockResponse("11111111111111111\n22222222222222222\n"); // sin etag
  };
  const cfg = { blacklist: { remoteEnabled: true, file, url: "https://p.test/a.txt", fallbackUrl: "", timeoutMs: 1000, refreshMs: 60000 } };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });

  const r1 = await bl.refresh();
  assert.equal(r1.status, "updated");
  await new Promise((r) => setTimeout(r, 20));
  const mtime = fs.statSync(file).mtimeMs;

  const r2 = await bl.refresh();
  assert.equal(calls, 2);
  assert.equal(r2.ok, true);
  assert.equal(r2.status, "hash-match");
  assert.equal(r2.hashMatch, true);
  assert.equal(r2.unchanged, true);
  assert.equal(fs.statSync(file).mtimeMs, mtime);
});

test("HTML o respuesta sin IDs NO sobrescribe local ni vacía memoria (no lo cuenta como actualizado)", async () => {
  const file = tmpFile("123456789012345678\n");
  let mode = "ok";
  const fetchImpl = async () => {
    if (mode === "html") {
      return mockResponse("<!DOCTYPE html><html><body>Error 123456789012345678</body></html>", { headers: { "content-type": "text/html" } });
    }
    if (mode === "empty") {
      return mockResponse("# nada aqui\nsin ids\n");
    }
    return mockResponse("123456789012345678\n");
  };
  const cfg = { blacklist: { remoteEnabled: true, file, url: "https://p.test/a.txt", fallbackUrl: "", timeoutMs: 1000, refreshMs: 60000 } };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });

  const rOk = await bl.refresh();
  assert.equal(rOk.ok, true);
  assert.equal(bl.isBlacklisted("123456789012345678"), true);

  for (const badMode of ["html", "empty"]) {
    mode = badMode;
    const r = await bl.refresh();
    assert.equal(r.ok, false);
    assert.equal(r.source, "local-fallback");
    assert.equal(r.status, "local-fallback");
    assert.equal(bl.isBlacklisted("123456789012345678"), true);
    assert.match(fs.readFileSync(file, "utf8"), /123456789012345678/);
  }
});

test("archivo local editado a mano: no manda If-None-Match viejo ni acepta 304 falso", async () => {
  const file = tmpFile("11111111111111111\n");
  let firstDone = false;
  let sawConditional = false;
  const fetchImpl = async (url, init) => {
    const inm = init.headers && (init.headers["if-none-match"] || init.headers["If-None-Match"]);
    if (inm) sawConditional = true;
    if (!firstDone) {
      firstDone = true;
      return mockResponse("11111111111111111\n", { headers: { etag: '"e1"' } });
    }
    if (inm) return mockResponse("", { status: 304 });
    return mockResponse("22222222222222222\n", { headers: { etag: '"e2"' } });
  };
  const cfg = { blacklist: { remoteEnabled: true, file, url: "https://p.test/a.txt", fallbackUrl: "", timeoutMs: 1000, refreshMs: 60000 } };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });

  await bl.refresh();
  // Usuario toca local a mano -> hash ya no coincide con meta.
  fs.writeFileSync(file, "33333333333333333\n", "utf8");
  const r = await bl.refresh();
  assert.equal(sawConditional, false); // no mandó If-None-Match con archivo local modificado
  assert.equal(r.ok, true);
  assert.equal(r.status, "updated");
  assert.equal(bl.isBlacklisted("22222222222222222"), true);
  assert.equal(bl.isBlacklisted("33333333333333333"), false);
});

test("GitHub commit pinning: detecta commit nuevo, baja por SHA y evita CDN stale de main", async () => {
  const file = tmpFile("");
  const shaA = "a".repeat(40);
  const shaB = "b".repeat(40);
  let currentCommit = shaA;
  let apiCalls = 0;
  let rawCalls = [];
  let failCommitApi = false;

  const fetchImpl = async (url) => {
    if (url.startsWith("https://api.github.com/repos/00kino547/pentaguard/commits")) {
      apiCalls += 1;
      if (failCommitApi) return mockResponse("rate limit", { status: 403 });
      return mockResponse(JSON.stringify([{ sha: currentCommit }]), { headers: { etag: `"commit-${currentCommit}"` } });
    }
    rawCalls.push(url);
    if (url.includes(`/${shaA}/`)) {
      return mockResponse("11111111111111111\n", { headers: { etag: '"raw-a"' } });
    }
    if (url.includes(`/${shaB}/`)) {
      return mockResponse("11111111111111111\n44444444444444444\n", { headers: { etag: '"raw-b"' } });
    }
    // URL original por branch (main): simulamos CDN STALE que sigue devolviendo versión vieja (shaA)!
    if (url.includes("/raw/refs/heads/main/")) {
      return mockResponse("11111111111111111\n", { headers: { etag: '"raw-a"' } });
    }
    throw new Error(`URL inesperada en mock: ${url}`);
  };

  const url = "https://github.com/00kino547/pentaguard/raw/refs/heads/main/blacklist-global-bot.txt";
  const cfg = { blacklist: { remoteEnabled: true, file, url, fallbackUrl: "", timeoutMs: 1000, refreshMs: 60000 } };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });

  const r1 = await bl.refresh();
  assert.equal(r1.ok, true);
  assert.equal(r1.commitSha, shaA);
  assert.equal(r1.status, "updated");
  assert.ok(rawCalls[0].includes(`/${shaA}/`));
  assert.equal(bl.isBlacklisted("44444444444444444"), false);

  // Segundo refresh con el mismo commit: commit-match sin bajar raw de nuevo.
  const rawCountAfterFirst = rawCalls.length;
  const r2 = await bl.refresh();
  assert.equal(r2.status, "commit-match");
  assert.equal(r2.unchanged, true);
  assert.equal(r2.hashMatch, true);
  assert.equal(rawCalls.length, rawCountAfterFirst);

  // Nuevo commit en GitHub: aunque raw/refs/heads/main sirva CDN stale, baja por SHA y trae IDs nuevos.
  currentCommit = shaB;
  rawCalls = [];
  const r3 = await bl.refresh();
  assert.equal(r3.ok, true);
  assert.equal(r3.commitSha, shaB);
  assert.equal(r3.status, "commit-updated");
  assert.ok(rawCalls[0].includes(`/${shaB}/`));
  assert.equal(bl.isBlacklisted("44444444444444444"), true);
  assert.match(fs.readFileSync(file, "utf8"), /44444444444444444/);

  // Si API de commits da 403 rate limit y branch main sirve CDN stale viejo, NO degrada el commit verificado.
  failCommitApi = true;
  const r4 = await bl.refresh();
  assert.equal(r4.ok, true);
  assert.equal(r4.status, "verified-local-kept");
  assert.equal(r4.commitSha, shaB);
  assert.equal(bl.isBlacklisted("44444444444444444"), true);
  assert.match(fs.readFileSync(file, "utf8"), /44444444444444444/);
  assert.ok(apiCalls >= 3);
});

test("GitHub sin ETag de commits API (304) también hace commit-match", async () => {
  const file = tmpFile("");
  const shaA = "c".repeat(40);
  let rawDownloads = 0;
  const fetchImpl = async (url) => {
    if (url.startsWith("https://api.github.com/repos/")) {
      return mockResponse(JSON.stringify([{ sha: shaA }]));
    }
    rawDownloads += 1;
    return mockResponse("123456789012345678\n");
  };
  const url = "https://raw.githubusercontent.com/00kino547/pentaguard/main/blacklist-global-bot.txt";
  const cfg = { blacklist: { remoteEnabled: true, file, url, fallbackUrl: "", timeoutMs: 1000, refreshMs: 60000 } };
  const bl = createBlacklistManager({ config: cfg, fetchImpl, logger: { warn() {}, info() {} } });
  await bl.refresh();
  const r2 = await bl.refresh();
  assert.equal(r2.status, "commit-match");
  assert.equal(rawDownloads, 1);
});
