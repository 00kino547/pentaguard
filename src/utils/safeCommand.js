const { PermissionFlagsBits } = require("discord.js");
const { getMember, safeRun } = require("./apiSafe");
const { isOwner } = require("./guards");
const visuals = require("./visuals");
const modCases = require("./modCases");

async function requireGuild(ctx) {
  if (ctx.guild) return null;
  return visuals.deny(ctx, visuals.TITLES.denied, "Este comando solo funciona en servidores.");
}

function requirePerms(ctx, perms = []) {
  const list = Array.isArray(perms) ? perms : [perms];
  if (isOwner(ctx.user && ctx.user.id)) return null;
  if (!ctx.member || !ctx.member.permissions || typeof ctx.member.permissions.has !== "function") {
    return visuals.deny(ctx, visuals.TITLES.denied, "No se pudieron verificar tus permisos.");
  }
  const missing = list.filter((perm) => {
    const bit = PermissionFlagsBits[perm];
    return bit ? !ctx.member.permissions.has(bit) : !ctx.member.permissions.has(perm);
  });
  if (missing.length === 0) return null;
  return visuals.deny(ctx, visuals.TITLES.denied, `Te faltan permisos: ${missing.join(", ")}`);
}

async function resolveTarget(ctx, user) {
  if (!user) return null;
  return getMember(ctx.guild, user.id, { logger: ctx.logger, allowPartial: true });
}

function checkAction(ctx, target, { action = "moderar", botPerm = null } = {}) {
  const guard = modCases.checkTarget(ctx, target, { action });
  if (!guard.ok) return visuals.deny(ctx, visuals.TITLES.denied, guard.reason);
  if (botPerm && ctx.guild.members && ctx.guild.members.me && ctx.guild.members.me.permissions) {
    const bit = PermissionFlagsBits[botPerm];
    if (bit && !ctx.guild.members.me.permissions.has(bit)) {
      return visuals.fail(ctx, visuals.TITLES.error, `Me falta el permiso ${botPerm} para ejecutar esta accion.`);
    }
  }
  return null;
}

function finishAction(ctx, {
  type,
  target = null,
  user = null,
  reason = null,
  durationMs = null,
  expiresAt = null,
  dm = null,
  title = null,
  description = "",
  kind = "primary",
  caseId = null,
  extra = [],
  record = true,
}) {
  const targetUser = user || (target && (target.user || target));
  const caseRecord = record
    ? modCases.recordCase({
        ctx,
        store: ctx.store,
        type,
        target,
        reason,
        durationMs,
        expiresAt,
        dm,
      })
    : null;

  return visuals.action(ctx, {
    kind,
    title: title || `${type} completado`,
    description,
    target: targetUser ? visuals.userTag(targetUser) : visuals.LABELS.unknown,
    moderator: ctx.user ? visuals.userTag(ctx.user) : null,
    reason: caseRecord ? caseRecord.reason : reason,
    caseId: caseId || (caseRecord && caseRecord.id) || null,
    duration: visuals.formatDurationMs(durationMs),
    thumbnail: visuals.memberAvatar(target || targetUser),
    extra,
  });
}

async function runAction(ctx, { label, run }) {
  const result = await safeRun(run, { logger: ctx.logger, label });
  if (result === null || result === false) {
    return visuals.fail(ctx, visuals.TITLES.error, "No pude completar la accion. Revisa mis permisos y la jerarquia de roles.");
  }
  return null;
}

module.exports = {
  requireGuild,
  requirePerms,
  resolveTarget,
  checkAction,
  finishAction,
  runAction,
};
