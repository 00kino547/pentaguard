const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { activeWarnings } = require("../../src/utils/modCases");

module.exports = {
  name: "warn",
  description: "Registra una advertencia para un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `warn @usuario [razon]`"));
    const reason = ((ctx.args || []).slice(1).join(" ") || "Sin razon").slice(0, 1000);
    const warning = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: member.id,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      ts: Date.now(),
      expiresAt: null,
    };
    ctx.store.addWarning(ctx.guild.id, warning);
    const total = activeWarnings(ctx.store, ctx.guild.id, member.id).length;
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "warn",
      userId: member.id,
      userTag: member.user.tag,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      extra: { warningId: warning.id },
    });
    ctx.store.addModlog(ctx.guild.id, { type: "warn", caseId: record.id, ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: member.id, reason });
    return ctx.reply(visuals.action(ctx, {
      kind: "warning",
      title: "Advertencia registrada",
      target: visuals.userTag(member.user),
      moderator: visuals.userTag(ctx.user),
      reason,
      caseId: record.id,
      thumbnail: visuals.memberAvatar(member),
      extra: [{ name: "Total activas", value: visuals.inlineCode(total), inline: true }],
    }));
  },
};
