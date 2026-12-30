const test = require("node:test");
const assert = require("node:assert/strict");
const version = require("../src/utils/version");

test("parsea AssemblyVer de 3 y 4 partes con PATCH por defecto 0", () => {
  const a = version.parseAssemblyVersion("26.12.1");
  assert.deepEqual(a.parts, [26, 12, 1, 0]);
  assert.equal(a.year, 2026);
  assert.equal(a.mm, 12);

  const b = version.parseAssemblyVersion("latest: 26.12.1.1\n");
  assert.deepEqual(b.parts, [26, 12, 1, 1]);
  assert.equal(version.formatAssemblyVersion(b), "26.12.1.1");

  const c = version.parseAssemblyVersion("2026.12.1.2");
  assert.equal(c.year, 2026);
  assert.deepEqual(c.parts, [26, 12, 1, 2]);
  assert.equal(version.formatAssemblyVersion(c), "26.12.1.2");
  assert.equal(version.compareAssemblyVersions("26.12.1.2", "2026.12.1.2"), 0);

  assert.equal(version.parseAssemblyVersion("no hay version"), null);
  assert.equal(version.parseAssemblyVersion("26.13.1.0"), null);
});

test("comparacion lexicografica de 4 partes y anclaje a fecha del dispositivo", () => {
  assert.equal(version.compareAssemblyVersions("26.12.1", "26.12.1.0"), 0);
  assert.equal(version.compareAssemblyVersions("26.12.1.0", "26.12.1.1"), -1);
  assert.equal(version.compareAssemblyVersions("26.12.2.0", "26.12.1.9"), 1);
  assert.equal(version.compareDatePeriod("26.12.1.0", "27.01.0.0"), -1);

  const date = new Date(2026, 11, 30);
  assert.equal(version.matchesDate("26.12.1", date), true);
  assert.equal(version.matchesDate("26.11.1", date), false);
  assert.equal(version.makeVersionForDate(date, 1, 1), "26.12.1.1");
  assert.deepEqual(version.deviceDateComponents(date), { year: 2026, yy: 26, mm: 12 });
});

test("evaluateVersions detecta updates y versiones atrasadas segun fecha local", () => {
  const date = new Date(2026, 11, 30);
  const update = version.evaluateVersions({ current: "26.12.1", remote: "26.12.1.1", date });
  assert.equal(update.status, "update_available");
  assert.equal(update.updateAvailable, true);
  assert.equal(update.currentDateMatch, true);
  assert.equal(update.remoteDateMatch, true);
  assert.equal(update.deviceDate, "26.12");

  const same = version.evaluateVersions({ current: "26.12.1.1", remote: "version: 26.12.1.1", date });
  assert.equal(same.status, "up_to_date");
  assert.equal(same.updateAvailable, false);

  const stale = version.evaluateVersions({ current: "26.12.1", remote: "26.11.2.0", date });
  assert.equal(stale.remoteStale, true);
  assert.equal(stale.updateAvailable, false);

  const mismatch = version.evaluateVersions({ current: "26.11.3.0", remote: "26.12.1.1", date });
  assert.equal(mismatch.status, "update_available");
  assert.equal(mismatch.currentDateMatch, false);
});

test("readPackageVersion lee la version local del proyecto", () => {
  const parsed = version.readPackageVersion();
  assert.deepEqual(parsed.parts, require("../package.json").version.split(".").map(Number).slice(0, 3).concat(Number(require("../package.json").version.split(".")[3] || 0)));
});
