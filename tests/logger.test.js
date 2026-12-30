const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createLogger } = require("../src/utils/logger");
const { checkForUpdates } = require("../src/utils/updateChecker");

test("logger writes ANSI colors to console and pure JSON to file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pg-log-"));
  const logs = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(" "));
  console.warn = (...args) => logs.push(args.join(" "));
  console.error = (...args) => logs.push(args.join(" "));
  try {
    const logger = createLogger({ level: "info", color: true, logsDir: dir });
    logger.info("Conectado como Penta Guard");
    logger.warn("Aviso", { error: "fallo" });
    logger.banner("Penta Guard 26.12.3", ["scheme=AssemblyVer"]);
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origErr;
  }
  assert.ok(logs.some((l) => l.includes("\x1b[")));
  assert.ok(logs.some((l) => l.includes("Conectado como Penta Guard")));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".log"));
  assert.equal(files.length, 1);
  const raw = fs.readFileSync(path.join(dir, files[0]), "utf8").trim().split("\n");
  assert.equal(raw.length, 2);
  for (const line of raw) {
    const parsed = JSON.parse(line);
    assert.ok(parsed.level);
    assert.ok(!line.includes("\x1b["));
  }
});

test("updateChecker no repite info cuando el resultado no cambia", async () => {
  const levels = [];
  const logger = {
    info: () => levels.push("info"),
    warn: () => levels.push("warn"),
    debug: () => levels.push("debug"),
  };
  const impl = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => "text/plain" },
    text: async () => "26.12.3",
  });
  await checkForUpdates({ current: "26.12.3", date: new Date(2026, 11, 30), fetchImpl: impl, logger });
  await checkForUpdates({ current: "26.12.3", date: new Date(2026, 11, 30), fetchImpl: impl, logger });
  assert.deepEqual(levels.slice(-2), ["info", "debug"]);
});
