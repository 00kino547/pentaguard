const https = require("https");

const INTENTS_BY_NAME = {
  Guilds: { bit: 1 << 0, privileged: false },
  GuildMembers: { bit: 1 << 1, privileged: true },
  GuildModeration: { bit: 1 << 2, privileged: false },
  GuildEmojisAndStickers: { bit: 1 << 3, privileged: false },
  GuildIntegrations: { bit: 1 << 4, privileged: false },
  GuildWebhooks: { bit: 1 << 5, privileged: false },
  GuildInvites: { bit: 1 << 6, privileged: false },
  GuildVoiceStates: { bit: 1 << 7, privileged: false },
  GuildPresences: { bit: 1 << 8, privileged: true },
  GuildMessages: { bit: 1 << 9, privileged: false },
  GuildMessageReactions: { bit: 1 << 10, privileged: false },
  GuildMessageTyping: { bit: 1 << 11, privileged: false },
  DirectMessages: { bit: 1 << 12, privileged: false },
  DirectMessageReactions: { bit: 1 << 13, privileged: false },
  DirectMessageTyping: { bit: 1 << 14, privileged: false },
  MessageContent: { bit: 1 << 15, privileged: true },
  GuildScheduledEvents: { bit: 1 << 16, privileged: false },
  AutoModerationConfiguration: { bit: 1 << 20, privileged: false },
  AutoModerationExecution: { bit: 1 << 21, privileged: false },
  GuildMessagePolls: { bit: 1 << 24, privileged: false },
  DirectMessagePolls: { bit: 1 << 25, privileged: false },
};

const APP_FLAG_TO_INTENT = [
  { flag: 1 << 12, intent: "GuildPresences" },
  { flag: 1 << 13, intent: "GuildPresences" },
  { flag: 1 << 14, intent: "GuildMembers" },
  { flag: 1 << 15, intent: "GuildMembers" },
  { flag: 1 << 18, intent: "MessageContent" },
  { flag: 1 << 19, intent: "MessageContent" },
];

function intentsToNumber(intents) {
  return intents.reduce((acc, name) => acc | (INTENTS_BY_NAME[name]?.bit || 0), 0);
}

function discordGet(route, token) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        method: "GET",
        hostname: "discord.com",
        path: `/api/v10${route}`,
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": "pentaguard-bot (local)",
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => {
          let parsed = null;
          try {
            parsed = body ? JSON.parse(body) : null;
          } catch (_) {
            parsed = { raw: body };
          }
          if (res.statusCode >= 200 && res.statusCode < 300) return resolve(parsed);
          const err = new Error(`Discord API ${res.statusCode}`);
          err.status = res.statusCode;
          err.body = parsed;
          reject(err);
        });
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function fetchApplicationInfo(token) {
  const data = await discordGet("/oauth2/applications/@me", token);
  return {
    id: data.id || null,
    name: data.name || null,
    flags: Number(data.flags || 0),
    botPublic: Boolean(data.bot_public),
    botRequireCodeGrant: Boolean(data.bot_require_code_grant),
  };
}

function detectEnabledPrivilegedIntents(appFlags) {
  const flags = Number(appFlags || 0);
  const enabled = new Set();
  for (const entry of APP_FLAG_TO_INTENT) {
    if ((flags & entry.flag) === entry.flag) enabled.add(entry.intent);
  }
  return {
    GuildMembers: enabled.has("GuildMembers"),
    GuildPresences: enabled.has("GuildPresences"),
    MessageContent: enabled.has("MessageContent"),
  };
}

function isPrivileged(name) {
  return Boolean(INTENTS_BY_NAME[name]?.privileged);
}

function reportRequestedIntents(requestedNames, enabledPrivileged) {
  const lines = [];
  lines.push("Intents solicitados por el codigo:");
  for (const name of requestedNames) {
    if (!isPrivileged(name)) {
      lines.push(`- ${name}: OK (no privilegiado)`);
      continue;
    }
    const enabled = Boolean(enabledPrivileged[name]);
    lines.push(`- ${name}: ${enabled ? "habilitado en Developer Portal" : "NO habilitado en Developer Portal"}`);
  }
  return lines.join("\n");
}

function disabledIntentsFromRequested(requestedNames, enabledPrivileged) {
  return requestedNames.filter((name) => isPrivileged(name) && !enabledPrivileged[name]);
}

function commandAvailability(activeIntentNames, options = {}) {
  const active = new Set(activeIntentNames);
  const available = [];
  const unavailable = [];
  const badSlashEnabled = Boolean(options.badSlashEnabled);

  available.push("Slash commands seguros: disponibles (no dependen de MessageContent)");
  available.push("Registro de slash commands por API: disponible");

  if (badSlashEnabled) {
    available.push("Slash commands destructivos (/bad_*): disponibles (respuestas efimeras)");
  } else {
    unavailable.push("Slash commands destructivos (/bad_*): deshabilitados (ENABLE_BAD_SLASH_COMMANDS=false o SAFE_MODE/DISABLE_BAD_COMMANDS=true)");
  }

  if (active.has("Guilds")) {
    available.push("Eventos base de guilds/miembros cache basicos: disponibles");
  } else {
    unavailable.push("Eventos base de guilds: no disponibles");
  }

  if (active.has("GuildMessages") && active.has("MessageContent")) {
    available.push("Comandos por prefijo ! (seguros): disponibles");
    available.push(`Comandos por prefijo ñ: (destructivos): disponibles si SAFE_MODE/DISABLE_BAD_COMMANDS estan en false`);
  } else {
    const missing = [];
    if (!active.has("GuildMessages")) missing.push("GuildMessages");
    if (!active.has("MessageContent")) missing.push("MessageContent");
    unavailable.push(`Comandos por prefijo ! y ñ: no disponibles (falta ${missing.join(", ")})`);
  }

  if (active.has("DirectMessages") && active.has("MessageContent")) {
    available.push("Lectura de DMs: disponible");
  } else {
    const missing = [];
    if (!active.has("DirectMessages")) missing.push("DirectMessages");
    if (!active.has("MessageContent")) missing.push("MessageContent");
    unavailable.push(`Lectura de DMs: no disponible (falta ${missing.join(", ")})`);
  }

  if (active.has("GuildMembers")) {
    available.push("GuildMembers: disponible (cache/lookups de miembros mas completos)");
  } else {
    unavailable.push("GuildMembers: no disponible (membercount y lookups pueden ser incompletos)");
  }

  if (active.has("GuildPresences")) {
    available.push("Presencias: disponibles");
  } else {
    unavailable.push("Presencias: no disponibles (no se usan actualmente)");
  }

  if (active.has("GuildInvites")) {
    available.push("GuildInvites: disponible (invite tracker de entradas)");
  } else {
    unavailable.push("GuildInvites: no disponible (invite tracker limitado a sincronizaciones por fetch)");
  }

  return { available, unavailable };
}

function formatAvailability(activeIntentNames, options = {}) {
  const { available, unavailable } = commandAvailability(activeIntentNames, options);
  const lines = [];
  lines.push("Comandos/funciones disponibles con los intents activos:");
  for (const item of available) lines.push(`- ${item}`);
  if (unavailable.length) {
    lines.push("");
    lines.push("Comandos/funciones NO disponibles:");
    for (const item of unavailable) lines.push(`- ${item}`);
  }
  return lines.join("\n");
}

module.exports = {
  INTENTS_BY_NAME,
  intentsToNumber,
  fetchApplicationInfo,
  detectEnabledPrivilegedIntents,
  isPrivileged,
  reportRequestedIntents,
  disabledIntentsFromRequested,
  commandAvailability,
  formatAvailability,
};
