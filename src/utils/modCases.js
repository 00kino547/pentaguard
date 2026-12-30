const { safeRun } = require("./apiSafe");
const { isOwner } = require("./guards");
const visuals = require("./visuals");
const { LABELS } = visuals;

const DEFAULT_REASON = "Sin razon especificada";

function normalizeReason(reason, fallback = DEFAULT_REASON) {
  const value = String(reason == null ? "" : reason).trim().slice(0, 1000);
  return value || fallback;
}

function checkTarget(ctx, targetMember, { action = "moderar" } = {}) {
  if (!ctx || !ctx.guild) return { ok: false, reason: "Este comando solo funciona en servidores." };
  if (!targetMember) return { ok: false, reason: "No encontre a ese miembro en el servidor." };

  const targetId = String(targetMember.id || "");
  const actorId = String(ctx.user && ctx.user.id || "");
  const config = ctx.config || {};
  const ownerSet = config.ownerSet || new Set();

  if (!isOwner(actorId) && ownerSet.has(targetId)) {
    return { ok: false, reason: "No puedes moderar a un owner del bot." };
  }
  if (targetId === actorId) {
    return { ok: false, reason: "No puedes aplicarte esta accion a ti mismo." };
  }
  const botMember = ctx.guild.members && ctx.guild.members.me;
  if (botMember && targetId === botMember.id) {
    return { ok: false, reason: "No puedes moderar al propio bot." };
  }

  const myRole = botMember && botMember.roles && botMember.roles.highest;
  const theirRole = targetMember.roles && targetMember.roles.highest;
  if (myRole && theirRole && theirRole.position >= myRole.position) {
    return { ok: false, reason: `No puedo ${action} a ese miembro: mi jerarquia no es superior.` };
  }

  const actorMember = ctx.member;
  const actorRole = actorMember && actorMember.roles && actorMember.roles.highest;
  if (!isOwner(actorId) && actorRole && theirRole && theirRole.position >= actorRole.position) {
    return { ok: false, reason: `No puedes ${action} a ese miembro: su rol es igual o superior al tuyo.` };
  }

  if (action === "banear" && targetMember.bannable === false) {
    return { ok: false, reason: "No puedo banear a ese miembro." };
  }
  if (action === "expulsar" && targetMember.kickable === false) {
    return { ok: false, reason: "No puedo expulsar a ese miembro." };
  }
  if (action === "moderar" && targetMember.moderatable === false) {
    return { ok: false, reason: "No puedo moderar a ese miembro." };
  }
  return { ok: true };
}

async function sendTargetDm({ ctx, target, title, description, caseId, moderatorTag, reason, durationMs }) {
  const user = target && (target.user || target);
  if (!user || typeof user.send !== "function") return false;
  const fields = [];
  if (moderatorTag) fields.push({ name: LABELS.moderator || "Moderador", value: moderatorTag, inline: true });
  const durationText = visuals.formatDurationMs(durationMs);
  if (durationText) fields.push({ name: LABELS.duration || "Duracion", value: durationText, inline: true });
  if (reason) fields.push({ name: LABELS.reason || "Razon", value: visuals.truncate(reason, 1024) });
  if (caseId) fields.push({ name: LABELS.case || "Caso", value: visuals.inlineCode(caseId), inline: true });

  const dmPayload = visuals.dm(ctx, title, description, { fields });
  const sent = await safeRun(() => user.send({ embeds: dmPayload.embeds, allowedMentions: { parse: [] } }), {
    logger: ctx.logger,
    label: `modcase:dm:${caseId || "unknown"}`,
    timeoutMs: 5000,
  });
  return sent !== null;
}

function modlogChannel(ctx, store) {
  const configured = store && typeof store.getModlogChannel === "function"
    ? store.getModlogChannel(ctx.guild.id)
    : null;
  const fallback = ctx.config && ctx.config.moderation && ctx.config.moderation.modlogChannelId;
  const id = configured || fallback;
  if (!id || !ctx.client || !ctx.client.channels || typeof ctx.client.channels.cache?.get !== "function") return null;
  const channel = ctx.client.channels.cache.get(id);
  return channel && typeof channel.send === "function" ? channel : null;
}

function recordCase({
  ctx,
  store,
  type,
  target = null,
  reason = null,
  durationMs = null,
  expiresAt = null,
  extra = {},
  dm = null,
}) {
  const targetUser = target && (target.user || target);
  const finalReason = normalizeReason(reason);
  const record = store.addCase(ctx.guild.id, {
    type,
    userId: targetUser ? targetUser.id : null,
    userTag: targetUser && targetUser.tag ? targetUser.tag : null,
    moderatorId: ctx.user ? ctx.user.id : null,
    moderatorTag: ctx.user && ctx.user.tag ? ctx.user.tag : null,
    reason: finalReason,
    durationMs,
    expiresAt,
    extra,
  });

  store.addModlog(ctx.guild.id, {
    type: `case:${type}`,
    caseId: record.id,
    userId: record.userId,
    userTag: record.userTag,
    moderatorId: record.moderatorId,
    moderatorTag: record.moderatorTag,
    reason: finalReason,
    durationMs,
    ts: record.ts,
  });

  const channel = modlogChannel(ctx, store);
  if (channel) {
    const embed = visuals.makeEmbed(ctx, {
      kind: "warning",
      title: `Caso #${record.id} · ${type}`,
      fields: caseFields(record),
      thumbnail: visuals.memberAvatar(target),
    });
    safeRun(() => channel.send({ embeds: [embed], allowedMentions: { parse: [] } }), {
      logger: ctx.logger,
      label: `modlog:case:${record.id}`,
      timeoutMs: 5000,
    }).catch(() => null);
  }

  if (dm && target) {
    sendTargetDm({
      ctx,
      target,
      title: dm.title,
      description: dm.description,
      caseId: record.id,
      moderatorTag: record.moderatorTag,
      reason: finalReason,
      durationMs: dm.showDuration ? durationMs : null,
    }).catch(() => null);
  }
  return record;
}

function activeWarnings(store, guildId, userId) {
  const now = Date.now();
  return store.listWarnings(guildId, userId).filter((w) => !w.expiresAt || Number(w.expiresAt) > now);
}

function caseFields(record) {
  const fields = [];
  if (record.userId) fields.push({ name: LABELS.target || "Usuario", value: `<@${record.userId}>`, inline: true });
  if (record.moderatorId) fields.push({ name: LABELS.moderator || "Moderador", value: `<@${record.moderatorId}>`, inline: true });
  if (record.durationMs) fields.push({ name: LABELS.duration || "Duracion", value: visuals.formatDurationMs(record.durationMs) || String(record.durationMs), inline: true });
  if (record.expiresAt) fields.push({ name: LABELS.expires || "Expira", value: visuals.formatDate(record.expiresAt), inline: true });
  fields.push({ name: LABELS.reason || "Razon", value: visuals.truncate(record.reason || LABELS.none || "Sin especificar", 1024) });
  return fields;
}

module.exports = {
  DEFAULT_REASON,
  normalizeReason,
  checkTarget,
  sendTargetDm,
  recordCase,
  activeWarnings,
  caseFields,
};
