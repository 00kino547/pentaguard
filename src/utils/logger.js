const fs = require("fs");
const path = require("path");

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function ts() {
  return new Date().toISOString();
}

function day() {
  return new Date().toISOString().slice(0, 10);
}

function serialize(value) {
  if (value instanceof Error) {
    return { message: value.message, stack: value.stack };
  }
  return value;
}

function createLogger(options = {}) {
  const levelName = String(options.level || "info").toLowerCase();
  const minLevel = LEVELS[levelName] || LEVELS.info;
  const logsDir = options.logsDir || path.join(process.cwd(), "logs");
  fs.mkdirSync(logsDir, { recursive: true });

  function write(level, message, meta) {
    if ((LEVELS[level] || 999) < minLevel) return;
    const lineObj = { ts: ts(), level, message, ...(meta !== undefined ? { meta: serialize(meta) } : {}) };
    const line = JSON.stringify(lineObj);
    const file = path.join(logsDir, `bot-${day()}.log`);

    const prefix = `[${lineObj.ts}] [${level.toUpperCase()}]`;
    const consoleMethod = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
    if (meta !== undefined) consoleMethod(prefix, message, meta instanceof Error ? meta.message : meta);
    else consoleMethod(prefix, message);

    try {
      fs.appendFileSync(file, line + "\n", "utf8");
    } catch (err) {
      console.error("[logger] No se pudo escribir log:", err.message);
    }
  }

  return {
    debug: (msg, meta) => write("debug", msg, meta),
    info: (msg, meta) => write("info", msg, meta),
    warn: (msg, meta) => write("warn", msg, meta),
    error: (msg, meta) => write("error", msg, meta),
    child(bindings = {}) {
      return {
        debug: (msg, meta) => write("debug", msg, { ...bindings, ...(meta && typeof meta === "object" ? meta : { value: meta }) }),
        info: (msg, meta) => write("info", msg, { ...bindings, ...(meta && typeof meta === "object" ? meta : { value: meta }) }),
        warn: (msg, meta) => write("warn", msg, { ...bindings, ...(meta && typeof meta === "object" ? meta : { value: meta }) }),
        error: (msg, meta) => write("error", msg, { ...bindings, ...(meta && typeof meta === "object" ? meta : { value: meta }) }),
      };
    },
  };
}

module.exports = { createLogger };
