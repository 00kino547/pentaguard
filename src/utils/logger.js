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
    return { message: value.message, stack: value.stack, ...(value.code ? { code: value.code } : {}) };
  }
  return value;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && !(value instanceof Error);
}

function compactValue(value) {
  if (value === null || value === undefined) return String(value);
  if (typeof value === "string") {
    if (value === "") return '""';
    return /^[a-zA-Z0-9_./:@#=-]+$/.test(value) ? value : JSON.stringify(value);
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Error) return value.message || String(value);
  if (Array.isArray(value)) {
    if (value.length <= 4 && value.every((v) => ["string", "number", "boolean"].includes(typeof v))) {
      return `[${value.map((v) => compactValue(v)).join(",")}]`;
    }
    return `[${value.length}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}";
    if (keys.length <= 4) {
      return `{${keys.map((k) => `${k}=${compactValue(value[k])}`).join(" ")}}`;
    }
    return `{${keys.length} keys}`;
  }
  return String(value);
}

function formatCompactMeta(meta, resolveGuildLabel) {
  if (meta === undefined) return "";
  if (meta instanceof Error) return ` | ${meta.message}`;
  if (!isPlainObject(meta)) return ` | ${compactValue(meta)}`;

  const parts = [];
  for (const [key, raw] of Object.entries(meta)) {
    if (raw === undefined) continue;
    let value = raw;
    if ((key === "guild" || key === "guildId" || key === "gid") && raw !== null && raw !== false) {
      const label = resolveGuildLabel(String(raw));
      if (label) {
        parts.push(`guild=${label} (${raw})`);
        continue;
      }
    }
    if (key === "guildName" && meta.guild) continue; // ya se muestra junto al id
    if (key === "error" && raw instanceof Error) {
      parts.push(`err=${compactValue(raw.message)}`);
      continue;
    }
    parts.push(`${key}=${compactValue(value)}`);
  }
  return parts.length ? ` | ${parts.join(" ")}` : "";
}

function createLogger(options = {}) {
  const levelName = String(options.level || "info").toLowerCase();
  const minLevel = LEVELS[levelName] || LEVELS.info;
  const compact = options.compact !== undefined ? Boolean(options.compact) : true;
  const logsDir = options.logsDir || path.join(process.cwd(), "logs");
  fs.mkdirSync(logsDir, { recursive: true });

  let guildNameResolver = typeof options.guildNameResolver === "function" ? options.guildNameResolver : null;

  function resolveGuildLabel(id) {
    if (!guildNameResolver || !id) return null;
    try {
      const name = guildNameResolver(String(id));
      return name ? String(name) : null;
    } catch (_) {
      return null;
    }
  }

  function enrichMeta(meta) {
    if (!isPlainObject(meta) || !guildNameResolver) return meta;
    const guildId = meta.guild || meta.guildId || meta.gid;
    if (!guildId || meta.guildName) return meta;
    const guildName = resolveGuildLabel(guildId);
    return guildName ? { ...meta, guildName } : meta;
  }

  function write(level, message, meta) {
    if ((LEVELS[level] || 999) < minLevel) return;
    const enriched = enrichMeta(meta);
    const serializedMeta = enriched !== undefined ? serialize(enriched) : undefined;
    const lineObj = {
      ts: ts(),
      level,
      message,
      ...(serializedMeta !== undefined ? { meta: serializedMeta } : {}),
    };
    // Archivo siempre JSON (útil para debug / parseo)
    const line = JSON.stringify(lineObj);
    const file = path.join(logsDir, `bot-${day()}.log`);

    const consoleMethod = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
    if (compact) {
      const time = lineObj.ts.slice(11, 19);
      const lvl = level.toUpperCase().padEnd(5, " ");
      const metaText = formatCompactMeta(meta, resolveGuildLabel);
      consoleMethod(`[${time}] ${lvl} ${message}${metaText}`);
    } else {
      const prefix = `[${lineObj.ts}] [${level.toUpperCase()}]`;
      if (meta !== undefined) consoleMethod(prefix, message, meta instanceof Error ? meta.message : meta);
      else consoleMethod(prefix, message);
    }

    try {
      fs.appendFileSync(file, line + "\n", "utf8");
    } catch (err) {
      console.error("[logger] No se pudo escribir log:", err.message);
    }
  }

  function mergeMeta(bindings, meta) {
    if (meta === undefined) return Object.keys(bindings).length ? bindings : undefined;
    if (isPlainObject(meta)) return { ...bindings, ...meta };
    return { ...bindings, value: meta };
  }

  const logger = {
    debug: (msg, meta) => write("debug", msg, meta),
    info: (msg, meta) => write("info", msg, meta),
    warn: (msg, meta) => write("warn", msg, meta),
    error: (msg, meta) => write("error", msg, meta),
    setGuildNameResolver(fn) {
      guildNameResolver = typeof fn === "function" ? fn : null;
    },
    child(bindings = {}) {
      return {
        debug: (msg, meta) => write("debug", msg, mergeMeta(bindings, meta)),
        info: (msg, meta) => write("info", msg, mergeMeta(bindings, meta)),
        warn: (msg, meta) => write("warn", msg, mergeMeta(bindings, meta)),
        error: (msg, meta) => write("error", msg, mergeMeta(bindings, meta)),
        setGuildNameResolver(fn) {
          guildNameResolver = typeof fn === "function" ? fn : null;
        },
      };
    },
  };

  return logger;
}

module.exports = { createLogger };
