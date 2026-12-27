const fs = require("fs");
const path = require("path");
const { safeRun } = require("./apiSafe");

const USER_ID_RE = /\b\d{17,20}\b/g;
const DEFAULT_PRIMARY = "https://pentaguard.dexlunmc.com/blacklist-global-bot.txt";
const DEFAULT_FALLBACK = "https://github.com/00kino547/pentaguard/raw/refs/heads/main/blacklist-global-bot.txt";
const SUPPORT_DEFAULT = "el soporte del bot";

function parseBlacklist(text) {
  const ids = new Set();
  for (const match of String(text || "").matchAll(USER_ID_RE)) {
    ids.add(match[0]);
  }
  return ids;
}

function readLocal(filePath, logger = console) {
  try {
    if (!fs.existsSync(filePath)) return new Set();
    return parseBlacklist(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] no se pudo leer archivo local", { filePath, error: error.message });
    }
    return new Set();
  }
}

function writeLocal(filePath, text, logger = console) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, String(text || ""), "utf8");
    return true;
  } catch (error) {
    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] no se pudo escribir archivo local", { filePath, error: error.message });
    }
    return false;
  }
}

async function fetchText(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "user-agent": "PentaGuard-Blacklist/1.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function createBlacklistManager(options = {}) {
  const config = options.config || {};
  const logger = options.logger || console;
  const settings = config.blacklist || {};
  const filePath = path.resolve(process.cwd(), settings.file || "data/blacklist-global-bot.txt");
  const primaryUrl = settings.url || DEFAULT_PRIMARY;
  const fallbackUrl = settings.fallbackUrl || DEFAULT_FALLBACK;
  const timeoutMs = Math.max(1000, Number(settings.timeoutMs) || 8000);
  const refreshMs = Math.max(60_000, Number(settings.refreshMs) || 10 * 60 * 1000);
  const supportContact = settings.supportContact || SUPPORT_DEFAULT;

  let ids = readLocal(filePath, logger);
  let timer = null;
  let refreshing = null;

  function isBlacklisted(userId) {
    const id = String(userId || "").trim();
    if (!/^\d{17,20}$/.test(id)) return false;
    return ids.has(id);
  }

  function message() {
    return `Est?s en la blacklist del bot y no puedes usar comandos. Si crees que es un error, contacta con ${supportContact}.`;
  }

  async function refresh() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      if (!settings.remoteEnabled) {
        ids = readLocal(filePath, logger);
        return { ok: true, source: "local", count: ids.size };
      }

      const attempts = [primaryUrl, fallbackUrl].filter(Boolean);
      for (const url of attempts) {
        try {
          const text = await fetchText(url, timeoutMs);
          const parsed = parseBlacklist(text);
          ids = parsed;
          writeLocal(filePath, text, logger);
          if (logger && typeof logger.info === "function") {
            logger.info("[blacklist] lista actualizada", { source: url, count: ids.size, file: filePath });
          }
          return { ok: true, source: url, count: ids.size };
        } catch (error) {
          logger.warn("[blacklist] fallo al descargar lista", { url, error: error.message });
        }
      }

      const local = readLocal(filePath, logger);
      if (local.size > 0) {
        ids = local;
      }
      if (logger && typeof logger.info === "function") {
        logger.info("[blacklist] usando archivo local", {
          source: "local-fallback",
          count: ids.size,
          file: filePath,
          keptPrevious: local.size === 0 && ids.size > 0,
        });
      }
      return { ok: false, source: "local-fallback", count: ids.size };
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function enforce({ ctx, isBad = false }) {
    const user = ctx && ctx.user;
    const guild = ctx && ctx.guild;
    const userId = user && user.id ? String(user.id) : "";
    if (!isBlacklisted(userId)) return { blocked: false };

    const shouldBan = Boolean(guild) && (isBad || Boolean(settings.banEnabled));
    let banned = false;

    if (shouldBan && userId) {
      const reason = "Blacklisted del bot";
      const directBan = guild.members && typeof guild.members.ban === "function"
        ? () => guild.members.ban(userId, { reason })
        : null;
      const member = ctx.member && typeof ctx.member.ban === "function" ? ctx.member : null;
      const action = member
        ? () => member.ban({ reason })
        : directBan;
      if (action) {
        const result = await safeRun(action, {
          logger,
          label: "blacklist:ban",
          timeoutMs: 8000,
        });
        banned = result !== null;
      }
    }

    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] usuario bloqueado", {
        userId,
        guild: guild ? guild.id : null,
        isBad,
        banned,
        banEnabled: Boolean(settings.banEnabled),
      });
    }

    return { blocked: true, banned, message: message() };
  }

  function start() {
    const initial = refresh().catch((error) => {
      logger.warn("[blacklist] refresh inicial fallo", { error: error.message });
      return { ok: false, error: error.message };
    });
    if (settings.remoteEnabled) {
      timer = setInterval(() => {
        refresh().catch((error) => {
          logger.warn("[blacklist] refresh fallo", { error: error.message });
        });
      }, refreshMs);
      timer.unref?.();
    }
    return initial;
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return {
    isBlacklisted,
    refresh,
    enforce,
    start,
    stop,
    message,
    get size() {
      return ids.size;
    },
    get filePath() {
      return filePath;
    },
  };
}

module.exports = {
  createBlacklistManager,
  parseBlacklist,
  DEFAULT_PRIMARY,
  DEFAULT_FALLBACK,
};
