const test = require("node:test");
const assert = require("node:assert/strict");
const { checkForUpdates } = require("../src/utils/updateChecker");

function fakeFetch(body, { status = 200, contentType = "text/plain" } = {}) {
  const calls = [];
  const impl = async (url, opts) => {
    calls.push({ url, opts });
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: (name) => (name === "content-type" ? contentType : null) },
      text: async () => body,
    };
  };
  return { impl, calls };
}

const DATE = new Date(2026, 11, 30);

test("updateChecker compara version.txt con la version local usando fecha del dispositivo", async () => {
  const { impl, calls } = fakeFetch("26.12.1.1\n");
  const result = await checkForUpdates({
    current: "26.12.1",
    date: DATE,
    fetchImpl: impl,
    url: "https://pentaguard.dexlunmc.com/version.txt",
  });

  assert.equal(result.ok, true);
  assert.equal(result.updateAvailable, true);
  assert.equal(result.status, "update_available");
  assert.equal(result.current, "26.12.1.0");
  assert.equal(result.remote, "26.12.1.1");
  assert.equal(result.deviceDate, "26.12");
  assert.equal(calls[0].url, "https://pentaguard.dexlunmc.com/version.txt");
});

test("updateChecker reporta up_to_date cuando coinciden", async () => {
  const { impl } = fakeFetch("26.12.1");
  const result = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: impl });
  assert.equal(result.ok, true);
  assert.equal(result.updateAvailable, false);
  assert.equal(result.status, "up_to_date");
});

test("updateChecker falla cerrado ante HTML, HTTP error o version invalida", async () => {
  const html = fakeFetch("<!doctype html><html><body>Cloudflare</body></html>", {
    contentType: "text/html",
  });
  const htmlResult = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: html.impl });
  assert.equal(htmlResult.ok, false);
  assert.match(htmlResult.error, /HTML/);

  const down = fakeFetch("", { status: 503 });
  const downResult = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: down.impl });
  assert.equal(downResult.ok, false);
  assert.match(downResult.error, /HTTP 503/);

  const junk = fakeFetch("sin version aqui");
  const junkResult = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: junk.impl });
  assert.equal(junkResult.ok, false);
  assert.match(junkResult.error, /AssemblyVer/);
});

test("updateChecker muestra causa (ENOTFOUND) y no repite warn en fallos identicos", async () => {
  const levels = [];
  const logger = { info: () => {}, debug: () => levels.push("debug"), warn: () => levels.push("warn") };
  const impl = async () => {
    const err = new Error("fetch failed");
    err.cause = { code: "ENOTFOUND" };
    throw err;
  };

  const first = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: impl, logger });
  const second = await checkForUpdates({ current: "26.12.1", date: DATE, fetchImpl: impl, logger });
  assert.equal(first.ok, false);
  assert.match(first.error, /fetch failed \(ENOTFOUND\)/);
  assert.equal(first.repeated, false);
  assert.equal(second.repeated, true);
  assert.deepEqual(levels, ["warn", "debug"]);
});

test("updateChecker avisa en logs cuando hay update y cuando la fecha local no coincide", async () => {
  const logs = [];
  const logger = {
    info: (...args) => logs.push(["info", ...args]),
    warn: (...args) => logs.push(["warn", ...args]),
  };
  const { impl } = fakeFetch("26.12.2.0");
  await checkForUpdates({ current: "26.11.1.0", date: DATE, fetchImpl: impl, logger });

  assert.ok(logs.some(([level, msg]) => level === "warn" && /nueva version disponible/.test(msg)));
  assert.ok(logs.some(([level, msg]) => level === "warn" && /YY.MM del dispositivo/.test(msg)));
});
