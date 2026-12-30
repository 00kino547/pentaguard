try {
  require("dotenv").config();
} catch (_) {
  // dotenv es opcional en tests/entornos sin dependencias instaladas.
}

function parseIdList(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map(String).map((v) => v.trim()).filter(Boolean);
  }
  return String(value)
    .split(/[\s,]+/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function parseBool(value, defaultValue = false) {
  if (value === undefined || value === null || value === "") return defaultValue;
  const v = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on", "si"].includes(v)) return true;
  if (["0", "false", "no", "n", "off"].includes(v)) return false;
  return defaultValue;
}

function parseIntSafe(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

// .env es la única fuente de configuración.
const config = {
  token: process.env.DISCORD_TOKEN || "",
  prefixBad: process.env.BAD_PREFIX || "ñ:",
  prefixSafe: process.env.SAFE_PREFIX || "!",
  ownerIds: parseIdList(
    process.env.OWNER_IDS || ["1233410235578847243", "982737567017480223"]
  ),
  guildId: process.env.GUILD_ID || "",
  slashScope: String(process.env.SLASH_SCOPE || "").trim().toLowerCase(),
  slashGuildIds: Array.from(new Set(parseIdList(process.env.SLASH_GUILD_IDS || []))),
  slashBridgeMs: Math.max(0, parseIntSafe(process.env.SLASH_BRIDGE_CLEANUP_MS, 15_000)),
  passiveGuildIds: parseIdList(process.env.PASSIVE_GUILD_IDS || []),
  onlySafeGuildIds: parseIdList(process.env.ONLY_SAFE_GUILD_IDS || []),
  rb3GuardId: process.env.RB3_GUARD_ID || "817892729173311549",
  activity: process.env.BOT_ACTIVITY || "La seguridad de tu servidor",
  logLevel: process.env.LOG_LEVEL || "info",
  logCompact: parseBool(process.env.LOG_COMPACT, true),
  language: process.env.LANGUAGE || "es",
  auditChannelId: process.env.AUDIT_CHANNEL_ID || "",
  auditNotificationsEnabled: parseBool(process.env.AUDIT_NOTIFICATIONS_ENABLED, true),
  automod: {
    enabled: parseBool(process.env.AUTOMOD_ENABLED, true),
    keywords: parseIdList(process.env.AUTOMOD_KEYWORDS || []),
    maxMentions: Math.max(0, parseIntSafe(process.env.AUTOMOD_MAX_MENTIONS, 8)),
    maxMessagesPerSecond: Math.max(
      1,
      parseIntSafe(process.env.AUTOMOD_MAX_MESSAGES_PER_SECOND, 8)
    ),
  },
  webPanel: {
    enabled: parseBool(process.env.WEB_PANEL_ENABLED, false),
    port: Math.max(1, parseIntSafe(process.env.WEB_PANEL_PORT, 3000)),
    token: process.env.WEB_PANEL_TOKEN || "",
  },
  blacklist: {
    // remote=true (default): consulta URLs y actualiza el archivo local (fallback). remote=false: modo offline, solo archivo local.
    remoteEnabled: parseBool(process.env.BLACKLIST_REMOTE_ENABLED, true),
    url:
      process.env.BLACKLIST_URL ||
      "https://pentaguard.dexlunmc.com/blacklist-global-bot.txt",
    fallbackUrl:
      process.env.BLACKLIST_FALLBACK_URL ||
      "https://github.com/00kino547/pentaguard/raw/refs/heads/main/blacklist-global-bot.txt",
    file: process.env.BLACKLIST_FILE || "data/blacklist-global-bot.txt",
    metaFile: process.env.BLACKLIST_META_FILE || "",
    commitCheck: parseBool(process.env.BLACKLIST_COMMIT_CHECK, true),
    refreshMs: Math.max(60_000, parseIntSafe(process.env.BLACKLIST_REFRESH_MS, 10 * 60 * 1000)),
    timeoutMs: Math.max(1000, parseIntSafe(process.env.BLACKLIST_TIMEOUT_MS, 8000)),
    // true: banea en guild al detectar usuario blacklisteado al usar comandos. false: solo bloquea comandos.
    // Los bad commands siempre banean/kickean si el bot puede.
    banEnabled: parseBool(process.env.BLACKLIST_BAN_ENABLED, false),
    // true: expulsion activa (ban, fallback kick) al entrar, al usar cualquier comando y en scans periodicos.
    autoEnforce: parseBool(process.env.BLACKLIST_AUTO_ENFORCE_ENABLED, true),
    supportContact: process.env.BLACKLIST_SUPPORT_CONTACT || "el soporte del bot",
  },
  moderation: {
    warnThreshold: Math.max(0, parseIntSafe(process.env.WARN_THRESHOLD, 0)),
    warnThresholdAction: ["timeout", "kick", "ban"].includes(String(process.env.WARN_THRESHOLD_ACTION || "").toLowerCase())
      ? String(process.env.WARN_THRESHOLD_ACTION).toLowerCase()
      : "timeout",
    warnThresholdMinutes: Math.max(1, parseIntSafe(process.env.WARN_THRESHOLD_MINUTES, 60)),
    warnThresholdBanDays: Math.max(0, Math.min(7, parseIntSafe(process.env.WARN_THRESHOLD_BAN_DAYS, 1))),
    warnExpireDays: Math.max(0, parseIntSafe(process.env.WARN_EXPIRE_DAYS, 0)),
    modlogChannelId: process.env.MODLOG_CHANNEL_ID || "",
  },
  jobsIntervalMs: Math.max(5000, parseIntSafe(process.env.JOBS_INTERVAL_MS, 30000)),
  safeMode: parseBool(process.env.SAFE_MODE, false),
  disableBadCommands: parseBool(process.env.DISABLE_BAD_COMMANDS, false),
  enableBadSlashCommands: parseBool(process.env.ENABLE_BAD_SLASH_COMMANDS, false),
  cooldownMs: Math.max(0, parseIntSafe(process.env.COMMAND_COOLDOWN_MS, 3000)),
  userRateLimit: {
    max: Math.max(1, parseIntSafe(process.env.USER_RATE_MAX, 8)),
    windowMs: Math.max(1000, parseIntSafe(process.env.USER_RATE_WINDOW_MS, 10000)),
  },
  dataDir: process.env.DATA_DIR || "data",
  dbFile: process.env.DB_FILE || "db.json",
  cleanupIntervalMs: Math.max(
    60000,
    parseIntSafe(process.env.CLEANUP_INTERVAL_MS, 30 * 60 * 1000)
  ),
  dataRetentionMs: Math.max(
    60_000,
    parseIntSafe(process.env.DATA_RETENTION_MS, 7 * 24 * 60 * 60 * 1000)
  ),
  proxy: {
    host: process.env.PROXY_HOST || "",
    port: Number(process.env.PROXY_PORT || 0),
    sockets: Number(process.env.PROXY_SOCKETS || 50),
  },
};

config.ownerSet = new Set(config.ownerIds);
config.passiveGuildSet = new Set(config.passiveGuildIds);
config.onlySafeGuildSet = new Set(config.onlySafeGuildIds);

module.exports = config;
