const config = require("./config");
const strings = require("./strings");

function compile(value) {
  if (typeof value !== "string") return value;
  const names = [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
  if (names.length === 0) return value;
  return (...args) => {
    const vars = {};
    if (args.length === 1 && args[0] && typeof args[0] === "object" && !Array.isArray(args[0])) {
      Object.assign(vars, args[0]);
    } else {
      names.forEach((name, index) => {
        vars[name] = args[index];
      });
    }
    return strings.interpolate(value, vars);
  };
}

function buildTable(table) {
  const out = {};
  for (const [key, value] of Object.entries(table || {})) {
    out[key] = compile(value);
  }
  return out;
}

const STRINGS = {
  es: buildTable(strings.i18n.es),
  en: buildTable(strings.i18n.en),
};

function t(key, ...args) {
  const lang = String(config.language || "es").toLowerCase().startsWith("en") ? "en" : "es";
  const table = STRINGS[lang] || STRINGS.es;
  const value = table[key] || STRINGS.es[key] || key;
  return typeof value === "function" ? value(...args) : value;
}

module.exports = { t, STRINGS, compile };
