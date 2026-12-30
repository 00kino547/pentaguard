const fs = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(__dirname, "..", "..", "config.json");

function interpolate(template, vars = {}) {
  return String(template == null ? "" : template).replace(/\{(\w+)\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(vars, key)) return match;
    const value = vars[key];
    return Array.isArray(value) ? value.join(", ") : String(value);
  });
}

function loadStrings(filePath = CONFIG_PATH) {
  const raw = fs.readFileSync(filePath, "utf8");
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("config.json debe contener un objeto");
  }
  return data;
}

const DATA = loadStrings();

function get(section, key, vars) {
  const entry = DATA[section] && DATA[section][key];
  if (entry === undefined) return key;
  if (vars && typeof entry === "string") return interpolate(entry, vars);
  return entry;
}

module.exports = {
  CONFIG_PATH,
  DATA,
  interpolate,
  loadStrings,
  get,
  versionScheme: DATA.versionScheme,
  i18n: DATA.i18n,
  raid: DATA.raid,
  ui: DATA.ui,
  updateChecker: DATA.updateChecker,
};
