const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget } = require("../../src/utils/safeCommand");
const { activeWarnings } = require("../../src/utils/modCases");
const { safeRun } = require("../../src/utils/apiSafe");

const BAN_DAYS_MS = 86_400_000;

module.exports = {
  name: "warn",
  description: "Registra una advertencia para un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "usuario", description: "Usuario a advertir", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
    { name: "expirar_dias", description: "Dias hasta que expire (0 = permanente)", type: 4, required: false, min_value: 0, max_value: 365 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);

    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || "Sin razon").trim().slice(0, 1000) || "Sin razon";
    const expireDays = Math.max(0, Math.min(365, Number(ctx.getInteger("expirar_dias", false)) || 0));
    const expiresAt = expireDays > 0 ? Date.now() + expireDays * BAN_DAYS_MS : null;
    const mod = ctx.config && ctx.config.moderation ? ctx.config.moderation : {};

    const warning = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: user.id,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      ts: Date.now(),
      expiresAt,
    };
    ctx.store.addWarning(ctx.guild.id, warning);
    const total = activeWarnings(ctx.store, ctx.guild.id, user.id).length;

    const caseRecord = ctx.store.addCase(ctx.guild.id, {
      type: "warn",
      userId: user.id,
      userTag: user.tag,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      expiresAt,
      extra: { warningId: warning.id },
    });
    ctx.store.addModlog(ctx.guild.id, {
      type: "warn",
      caseId: caseRecord.id,
      ts: Date.now(),
      guildId: ctx.guild.id,
      moderatorId: ctx.user.id,
      targetId: user.id,
      reason,
    });

    let escalation = null;
    if (mod.warnThreshold > 0 && total >= mod.warnThreshold) {
      const member = await resolveTarget(ctx, user);
      const action = mod.warnThresholdAction || "timeout";
      const escalateReason = `Umbral de ${mod.warnThreshold} advertencias alcanzado`;
      if (action === "timeout" && member) {
        const until = Date.now() + (mod.warnThresholdMinutes || 60) * 60_000;
        const ok = await safeRun(
          () => member.timeout(until, escalateReason).then(() => true),
          { logger: ctx.logger, label: "slash:warn:threshold_timeout" }
        );
        if (ok) escalation = `Timeout automático (${mod.warnThresholdMinutes || 60}m)`;
      } else if (action === "kick" && member) {
        const ok = await safeRun(() => member.kick(escalateReason).then(() => true), {
          logger: ctx.logger,
          label: "slash:warn:threshold_kick",
        });
        if (ok) escalation = "Expulsion automatica";
      } else if (action === "ban") {
        const ok = await safeRun(
          () => ctx.guild.members.ban(user.id, { reason: escalateReason, deleteMessageSeconds: (mod.warnThresholdBanDays || 1) * 86_400 }).then(() => true),
          { logger: ctx.logger, label: "slash:warn:threshold_ban" }
        );
        if (ok) escalation = "Baneo automatico";
      }
    }

    return ctx.reply(
      visuals.action(ctx, {
        kind: "warning",
        title: "Advertencia registrada",
        target: visuals.userTag(user),
        moderator: visuals.userTag(ctx.user),
        reason,
        caseId: caseRecord.id,
        thumbnail: visuals.memberAvatar(user),
        extra: [
          { name: "Total activas", value: visuals.inlineCode(total), inline: true },
          ...(expiresAt ? [{ name: "Expira", value: visuals.formatDate(expiresAt), inline: true }] : []),
          ...(escalation ? [{ name: "Accion automatica", value: escalation, inline: false }] : []),
        ],
      })
    );
  },
};
