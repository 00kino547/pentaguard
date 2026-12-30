const { setTimeout: delay } = require("node:timers/promises");
const { Events } = require("discord.js");
const { safeRun, getMembers, withTimeout } = require("./apiSafe");

const REMOVE_TIMEOUT_MS = 8000;
const SCAN_CONCURRENCY = 4;
const FAIL_WARN_COOLDOWN_MS = 30 * 60_000;

const inFlight = new Set();
const lastFailWarn = new Map();

async function mapBoundedSilent(items, action, { concurrency = SCAN_CONCURRENCY, maxTotalMs = 60_000, timeoutMs = 20_000 } = {}) {
  const list = Array.from(items);
  const startedAt = Date.now();
  let ok = 0;
  let failed = 0;
  let cursor = 0;

  const expired = () => Date.now() - startedAt >= maxTotalMs;

  async function worker() {
    while (!expired()) {
      const index = cursor;
      cursor += 1;
      if (index >= list.length) return;
      try {
        await withTimeout(Promise.resolve().then(() => action(list[index], index)), timeoutMs, "blacklist:scan");
        ok += 1;
      } catch (_) {
        failed += 1;
      }
      if (!expired()) await delay(50);
    }
  }

  const workers = Math.max(1, Math.min(concurrency, list.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return { ok, failed };
}

function recordRemoval(store, guild, meta, logger) {
  if (store && typeof store.addAudit === "function") {
    try {
      store.addAudit(guild.id, { type: "blacklist_remove", ...meta });
    } catch (_) {}
  }
  if (store && typeof store.addModlog === "function") {
    try {
      store.addModlog(guild.id, { type: "blacklist_remove", ts: Date.now(), ...meta });
    } catch (_) {}
  }
  if (logger && typeof logger.warn === "function") {
    logger.warn("[blacklist] miembro eliminado", meta);
  }
}

async function attemptRemoval({
  member = null,
  guild = null,
  userId = "",
  logger = console,
  reason = "Blacklisted del bot",
  store = null,
}) {
  const id = String((member && member.id) || userId || "");
  if (!id) return { removed: false, action: null, reason: "sin_id" };

  const target = member || (guild && guild.members && typeof guild.members.cache?.get === "function"
    ? guild.members.cache.get(id)
    : null);
  const key = `${guild ? guild.id : "?"}:${id}`;
  if (inFlight.has(key)) return { removed: false, action: null, reason: "in_progress" };
  inFlight.add(key);

  try {
    const actions = [];
    if (target && typeof target.ban === "function" && target.bannable !== false) {
      actions.push(["ban", () => target.ban({ reason })]);
    } else if (guild && guild.members && typeof guild.members.ban === "function") {
      actions.push(["ban", () => guild.members.ban(id, { reason })]);
    }
    if (target && typeof target.kick === "function" && target.kickable !== false) {
      actions.push(["kick", () => target.kick(reason)]);
    } else if (guild && guild.members && typeof guild.members.kick === "function") {
      actions.push(["kick", () => guild.members.kick(id, reason)]);
    }

    for (const [action, run] of actions) {
      const result = await safeRun(run, {
        logger: { warn() {} },
        label: `blacklist:${action}`,
        timeoutMs: REMOVE_TIMEOUT_MS,
      });
      if (result !== null) {
        lastFailWarn.delete(key);
        const meta = {
          guild: guild ? guild.id : null,
          userId: id,
          tag: target && target.user ? target.user.tag : null,
          action,
          reason,
        };
        if (guild) recordRemoval(store, guild, meta, logger);
        return { removed: true, action };
      }
    }

    const now = Date.now();
    const last = lastFailWarn.get(key) || 0;
    if (now - last >= FAIL_WARN_COOLDOWN_MS && logger && typeof logger.warn === "function") {
      lastFailWarn.set(key, now);
      logger.warn("[blacklist] sin permisos para banear/kickear", { guild: guild ? guild.id : null, userId: id });
    }
    return { removed: false, action: null, reason: "sin_permisos" };
  } finally {
    inFlight.delete(key);
  }
}

async function scanGuild({
  guild,
  blacklist,
  logger = console,
  store = null,
  isOwner = () => false,
  force = false,
  reason = "Blacklisted del bot",
} = {}) {
  if (!guild || !blacklist || !guild.members) return { scanned: 0, removed: 0, failed: 0 };

  const members = await getMembers(guild, {
    force,
    logger: { warn() {}, debug() {} },
    allowPartial: true,
    timeoutMs: 15_000,
  });
  if (members.length === 0) return { scanned: 0, removed: 0, failed: 0 };

  const botId = guild.client && guild.client.user ? guild.client.user.id : null;
  const targets = members.filter((member) =>
    member &&
    member.id &&
    blacklist.isBlacklisted(member.id) &&
    !isOwner(member.id) &&
    member.id !== botId
  );
  if (targets.length === 0) return { scanned: members.length, removed: 0, failed: 0 };

  const result = await mapBoundedSilent(targets, (member) =>
    attemptRemoval({
      member,
      guild,
      userId: member.id,
      logger,
      reason,
      store,
    }).then((outcome) => {
      if (!outcome.removed) throw new Error(outcome.reason || "no removido");
      return outcome.action;
    }), {
    concurrency: SCAN_CONCURRENCY,
    maxTotalMs: 60_000,
  });

  return { scanned: members.length, removed: result.ok, failed: result.failed };
}

function startBlacklistEnforcer({
  client,
  config,
  blacklist,
  logger,
  store,
} = {}) {
  const settings = (config && config.blacklist) || {};
  const isOwner = (userId) => Boolean(config && config.ownerSet && config.ownerSet.has(String(userId)));
  const reason = settings.banReason || "Blacklisted del bot";

  const onMemberAdd = (member) => {
    if (!member || !blacklist || !blacklist.isBlacklisted(member.id)) return;
    if (isOwner(member.id) || (client.user && member.id === client.user.id)) return;
    attemptRemoval({
      member,
      guild: member.guild,
      userId: member.id,
      logger,
      reason,
      store,
    }).catch((error) => {
      if (logger && typeof logger.warn === "function") {
        logger.warn("[blacklist] memberAdd fallo", { error: error.message, userId: member.id });
      }
    });
  };

  client.on(Events.GuildMemberAdd, onMemberAdd);

  const scanAll = async (options = {}) => {
    const guilds = Array.from(client.guilds.cache.values());
    const result = await mapBoundedSilent(guilds, (guild) => scanGuild({
      guild,
      blacklist,
      logger,
      store,
      isOwner,
      reason,
      ...options,
    }), {
      concurrency: 2,
      maxTotalMs: 120_000,
      timeoutMs: 90_000,
    });
    return { guilds: result.ok, failedGuilds: result.failed };
  };

  return {
    scanAll,
    stop: () => client.off(Events.GuildMemberAdd, onMemberAdd),
  };
}

module.exports = {
  attemptRemoval,
  scanGuild,
  startBlacklistEnforcer,
};
