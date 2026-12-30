const { getMember, safeRun } = require("./apiSafe");
const { raid: strings } = require("./strings");

const RB3_GUARD_ID = "817892729173311549";
const KICK_TIMEOUT_MS = 4000;
const STRIP_TIMEOUT_MS = 3000;

const inFlight = new Set();

function record(store, guild, member, action, stripped, logger) {
  const meta = {
    guild: guild.id,
    userId: member.id,
    tag: member.user ? member.user.tag : null,
    action,
    rolesStripped: stripped,
  };
  logger.warn("RB3 Guard comprobado", meta);
  if (store && typeof store.addAudit === "function") {
    store.addAudit(guild.id, { type: "rb3_guard", ...meta });
  }
  if (store && typeof store.addModlog === "function") {
    store.addModlog(guild.id, { type: "rb3_guard", ts: Date.now(), targetId: member.id, ...meta });
  }
}

async function handleRb3Guard({ guild, config, logger, store }) {
  const id = (config && config.rb3GuardId) || RB3_GUARD_ID;
  if (!guild || !id) return { action: "none" };
  if (inFlight.has(guild.id)) return { action: "in_progress" };
  inFlight.add(guild.id);

  try {
    const cached = guild.members && guild.members.cache ? guild.members.cache.get(id) : null;
    const member = cached || (await getMember(guild, id, { logger }));
    if (!member) return { action: "not_found" };

    let stripped = 0;
    let target = member;
    if (!target.kickable && target.manageable && target.roles && target.roles.cache) {
      // Si la jerarquia lo protege, se le quitan los roles editables para poder expulsarlo.
      const roles = Array.from(target.roles.cache.values()).filter(
        (role) => role.id !== guild.id && role.editable && !role.managed
      );
      for (const role of roles) {
        const result = await safeRun(
          () => target.roles.remove(role, strings.reasons.rb3Strip),
          { logger, label: `rb3:strip:${role.id}`, timeoutMs: STRIP_TIMEOUT_MS }
        );
        if (result !== null) stripped += 1;
      }
      if (stripped > 0) {
        target = (await getMember(guild, id, { logger, force: true })) || target;
      }
    }

    if (target.kickable) {
      const kicked = await safeRun(
        () => target.kick(strings.reasons.rb3Kick).then(() => true),
        { logger, label: "rb3:kick", timeoutMs: KICK_TIMEOUT_MS }
      );
      const action = kicked ? "kicked" : "kick_failed";
      record(store, guild, target, action, stripped, logger);
      return { action, stripped };
    }

    record(store, guild, target, "not_kickable", stripped, logger);
    return { action: "not_kickable", stripped };
  } finally {
    inFlight.delete(guild.id);
  }
}

module.exports = { handleRb3Guard, RB3_GUARD_ID, KICK_TIMEOUT_MS, STRIP_TIMEOUT_MS };
