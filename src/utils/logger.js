const fs = require("fs");
const path = require("path");

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

const ANSI = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  time: "\x1b[90m",
  debug: "\x1b[90m",
  info: "\x1b[36m",
  success: "\x1b[32m",
  warn: "\x1b[33m",
  error: "\x1b[31m",
  key: "\x1b[35m",
  value: "\x1b[37m",
  brand: "\x1b[38;5;82m",
  border: "\x1b[38;5;240m",
};

const SUCCESS_WORDS = /(completad[oa]|registrad[oa]s?|conectad[oa]|activ[oa]|list[oa]|enviad[oa]|cread[oa]|ok|desbloquead[oa]|refrescad[oa]|cargad[oa]|actualizad[oa]|limpiad[oa])/i;

function useColor(stream) {
  if (process.env.NO_COLOR !== undefined || process.env.FORCE_COLOR === "0") return false;
  if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== "0") return true;
  return Boolean(stream && stream.isTTY);
}

function paint(text, code, enabled) {
  if (!enabled || !code) return String(text);
  return `${code}${text}${ANSI.reset}`;
}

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

function formatCompactMeta(meta, resolveGuildLabel, color) {
  if (meta === undefined) return "";
  if (meta instanceof Error) return ` ${paint("|", ANSI.dim, color)} ${paint(meta.message, ANSI.error, color)}`;
  if (!isPlainObject(meta)) return ` ${paint("|", ANSI.dim, color)} ${compactValue(meta)}`;

  const parts = [];
  for (const [key, raw] of Object.entries(meta)) {
    if (raw === undefined) continue;
    let value = raw;
    if ((key === "guild" || key === "guildId" || key === "gid") && raw !== null && raw !== false) {
      const label = resolveGuildLabel(String(raw));
      if (label) {
        parts.push(`${paint(`guild=${label} (${raw})`, ANSI.value, color)}`);
        continue;
      }
    }
    if (key === "guildName" && meta.guild) continue;
    if (key === "error" && raw instanceof Error) {
      parts.push(`${paint("err", ANSI.key, color)}=${paint(compactValue(raw.message), ANSI.error, color)}`);
      continue;
    }
    parts.push(`${paint(key, ANSI.key, color)}=${paint(compactValue(value), ANSI.value, color)}`);
  }
  return parts.length ? ` ${paint("|", ANSI.dim, color)} ${parts.join(" ")}` : "";
}

function createLogger(options = {}) {
  const levelName = String(options.level || "info").toLowerCase();
  const minLevel = LEVELS[levelName] || LEVELS.info;
  const compact = options.compact !== undefined ? Boolean(options.compact) : true;
  const logsDir = options.logsDir || path.join(process.cwd(), "logs");
  fs.mkdirSync(logsDir, { recursive: true });

  let guildNameResolver = typeof options.guildNameResolver === "function" ? options.guildNameResolver : null;
  const colorize = options.color === undefined ? useColor(process.stdout) : Boolean(options.color);
  const colors = { ...ANSI };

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

  function appendFile(lineObj) {
    const file = path.join(logsDir, `bot-${day()}.log`);
    try {
      fs.appendFileSync(file, JSON.stringify(lineObj) + "\n", "utf8");
    } catch (err) {
      console.error("[logger] No se pudo escribir log:", err.message);
    }
  }

  let lastEmit = null;
  let lastSig = null;
  let pendingRepeats = 0;
  const DEDUP_WINDOW_MS = 20_000;

  function flushRepeats() {
    if (!lastEmit || pendingRepeats === 0) return;
    const n = pendingRepeats;
    pendingRepeats = 0;
    lastEmit.method(`${lastEmit.out} ${paint(`(x${n})`, ANSI.warn, colorize)}`);
  }

  function emitConsole(level, out, consoleMethod, lineObj, meta, metaText) {
    if (!compact) {
      consoleMethod(out);
      return;
    }
    const sig = level + "|" + String(lineObj.message) + "|" + metaText;
    const now = Date.now();
    if (sig === lastSig && lastEmit && now - lastEmit.at < DEDUP_WINDOW_MS) {
      pendingRepeats += 1;
      lastEmit.at = now;
      return;
    }
    flushRepeats();
    lastSig = sig;
    lastEmit = { out, method: consoleMethod, at: now };
    consoleMethod(out);
  }

  function write(level, message, meta) {
    const enriched = enrichMeta(meta);
    const serializedMeta = enriched !== undefined ? serialize(enriched) : undefined;
    const lineObj = {
      ts: ts(),
      level,
      message,
      ...(serializedMeta !== undefined ? { meta: serializedMeta } : {}),
    };

    // El archivo JSON conserva todo (incluido debug); la consola solo muestra >= minLevel.
    appendFile(lineObj);
    if ((LEVELS[level] || 999) < minLevel) return;

    const consoleMethod = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
    if (compact) {
      const time = paint(lineObj.ts.slice(11, 19), ANSI.time, colorize);
      const isSuccess = level === "info" && SUCCESS_WORDS.test(String(message));
      const levelColor = level === "error" ? ANSI.error
        : level === "warn" ? ANSI.warn
          : level === "debug" ? ANSI.debug
            : isSuccess ? ANSI.success : ANSI.info;
      const textColor = level === "error" ? ANSI.error
        : level === "warn" ? ANSI.warn
          : level === "debug" ? ANSI.debug
            : isSuccess ? ANSI.success : ANSI.bold;
      const label = paint(level.toUpperCase().padEnd(5, " "), levelColor, colorize);
      const text = paint(String(message), textColor, colorize);
      const metaText = formatCompactMeta(meta, resolveGuildLabel, colorize);
      const out = `${time} ${label} ${text}${metaText}`;
      emitConsole(level, out, consoleMethod, lineObj, meta, metaText);
    } else {
      const prefix = `[${lineObj.ts}] [${level.toUpperCase()}]`;
      if (meta !== undefined) consoleMethod(prefix, message, meta instanceof Error ? meta.message : meta);
      else consoleMethod(prefix, message);
    }
  }

  function banner(title, lines = []) {
    const text = String(title || "Penta Guard");
    const body = Array.isArray(lines) ? lines.filter(Boolean).map((l) => String(l)) : [];
    const maxLen = Math.max(30, text.length, ...body.map((l) => l.length));
    const inner = maxLen + 4;
    const borderL = (s) => paint(s, ANSI.border, colorize);
    const top = borderL("┌" + "─".repeat(inner) + "┐");
    const bottom = borderL("└" + "─".repeat(inner) + "┘");
    const row = (raw, colored) =>
      borderL("│  ") + colored + " ".repeat(Math.max(0, maxLen - raw.length)) + borderL("  │");
    const rows = [
      top,
      row(text, paint(text, ANSI.brand + ANSI.bold, colorize)),
      borderL("│" + " ".repeat(inner) + "│"),
      ...body.map((line) => row(line, paint(line, ANSI.value, colorize))),
      bottom,
    ];
    console.log("\n" + rows.join("\n") + "\n");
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
    banner,
    paint: (text, code) => paint(text, code, colorize),
    color: colorize,
    colors,
    setGuildNameResolver(fn) {
      guildNameResolver = typeof fn === "function" ? fn : null;
    },
    child(bindings = {}) {
      return {
        debug: (msg, meta) => write("debug", msg, mergeMeta(bindings, meta)),
        info: (msg, meta) => write("info", msg, mergeMeta(bindings, meta)),
        warn: (msg, meta) => write("warn", msg, mergeMeta(bindings, meta)),
        error: (msg, meta) => write("error", msg, mergeMeta(bindings, meta)),
        banner,
        paint: (text, code) => paint(text, code, colorize),
        color: colorize,
        colors,
        setGuildNameResolver(fn) {
          guildNameResolver = typeof fn === "function" ? fn : null;
        },
      };
    },
  };

  const flushTimer = setInterval(flushRepeats, 30_000);
  if (typeof flushTimer.unref === "function") flushTimer.unref();

  return logger;
}

module.exports = { createLogger };
