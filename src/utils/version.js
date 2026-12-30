const fs = require("fs");
const path = require("path");

const PACKAGE_PATH = path.join(__dirname, "..", "..", "package.json");
const ASSEMBLY_VERSION_RE = /\b(\d{2,4})\.(\d{1,2})\.(\d{1,3})(?:\.(\d{1,6}))?\b/;
const BASE_YEAR = 2000;

function normalizeYear(year) {
  if (year >= 100) return year;
  return BASE_YEAR + year;
}

function deviceDateComponents(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) throw new Error("fecha invalida");
  return {
    year: d.getFullYear(),
    yy: d.getFullYear() % 100,
    mm: d.getMonth() + 1,
  };
}

function parseAssemblyVersion(raw) {
  const text = String(raw == null ? "" : raw).trim();
  const match = text.match(ASSEMBLY_VERSION_RE);
  if (!match) return null;

  const yy = Number(match[1]);
  const mm = Number(match[2]);
  const drop = Number(match[3]);
  const patch = match[4] === undefined ? 0 : Number(match[4]);
  const year = normalizeYear(yy);

  if (yy < 0 || yy > 9999 || mm < 1 || mm > 12 || drop < 0 || patch < 0) return null;

  const shortYear = year % 100;
  return {
    text: match[0],
    parts: [shortYear, mm, drop, patch],
    year,
    yy: shortYear,
    mm,
    drop,
    patch,
  };
}

function formatAssemblyVersion(version) {
  const parsed = typeof version === "string" ? parseAssemblyVersion(version) : version;
  if (!parsed) return "";
  return `${parsed.parts[0]}.${parsed.parts[1]}.${parsed.parts[2]}.${parsed.parts[3]}`;
}

function compareAssemblyVersions(left, right) {
  const a = typeof left === "string" ? parseAssemblyVersion(left) : left;
  const b = typeof right === "string" ? parseAssemblyVersion(right) : right;
  if (!a || !b) return null;
  for (let i = 0; i < 4; i += 1) {
    if (a.parts[i] !== b.parts[i]) return a.parts[i] > b.parts[i] ? 1 : -1;
  }
  return 0;
}

function compareDatePeriod(left, right) {
  const a = typeof left === "string" ? parseAssemblyVersion(left) : left;
  const b = typeof right === "string" ? parseAssemblyVersion(right) : right;
  if (!a || !b) return null;
  if (a.year !== b.year) return a.year > b.year ? 1 : -1;
  if (a.mm !== b.mm) return a.mm > b.mm ? 1 : -1;
  return 0;
}

function matchesDate(version, date = new Date()) {
  const parsed = typeof version === "string" ? parseAssemblyVersion(version) : version;
  if (!parsed) return false;
  const device = deviceDateComponents(date);
  return parsed.year === device.year && parsed.mm === device.mm;
}

function makeVersionForDate(date = new Date(), drop = 1, patch = 0) {
  const device = deviceDateComponents(date);
  return `${device.yy}.${device.mm}.${drop}.${patch}`;
}

function readPackageVersion(filePath = PACKAGE_PATH) {
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const version = parseAssemblyVersion(data.version);
  if (!version) throw new Error(`package.json version invalida para AssemblyVer: ${data.version}`);
  return version;
}

function evaluateVersions({ current, remote, date = new Date() }) {
  const local = typeof current === "string" ? parseAssemblyVersion(current) : current;
  const latest = typeof remote === "string" ? parseAssemblyVersion(remote) : remote;
  if (!local || !latest) return null;

  const device = deviceDateComponents(date);
  const cmp = compareAssemblyVersions(local, latest);
  const periodCmp = compareDatePeriod(local, latest);
  const localOnDate = local.year === device.year && local.mm === device.mm;
  const remoteOnDate = latest.year === device.year && latest.mm === device.mm;
  const remoteStale = latest.year < device.year || (latest.year === device.year && latest.mm < device.mm);
  const updateAvailable = cmp < 0 && !remoteStale;

  let status;
  if (updateAvailable) status = "update_available";
  else if (cmp === 0) status = "up_to_date";
  else if (cmp > 0) status = "ahead";
  else status = "remote_stale";

  return {
    status,
    current: formatAssemblyVersion(local),
    remote: formatAssemblyVersion(latest),
    updateAvailable,
    currentDateMatch: localOnDate,
    remoteDateMatch: remoteOnDate,
    remoteStale,
    deviceDate: `${device.yy}.${String(device.mm).padStart(2, "0")}`,
    dateYearMonth: `${device.year}-${String(device.mm).padStart(2, "0")}`,
    versionDiff: cmp,
    datePeriodDiff: periodCmp,
  };
}

module.exports = {
  ASSEMBLY_VERSION_RE,
  PACKAGE_PATH,
  deviceDateComponents,
  parseAssemblyVersion,
  formatAssemblyVersion,
  compareAssemblyVersions,
  compareDatePeriod,
  matchesDate,
  makeVersionForDate,
  readPackageVersion,
  evaluateVersions,
};
