const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { activeWarnings } = require("../../src/utils/modCases");

module.exports = {
  name: "warnings",
  aliases: ["warns"],
  description: "Muestra advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const member = (ctx.args && ctx.args.length ? pickMember(ctx.message, ctx.args) : ctx.member) || ctx.member;
    const warns = activeWarnings(ctx.store, ctx.guild.id, member.id);
    const lines = warns.slice(-10).map((w, i) =>
      `${i + 1}. ${visuals.formatDate(w.ts)} · ${visuals.truncate(w.reason, 180)} · ${w.moderatorTag || w.moderatorId || visuals.LABELS.unknown}`
    );
    return ctx.reply(visuals.info(ctx, "Advertencias", warns.length ? `${visuals.userTag(member.user)} tiene **${warns.length}** advertencias activas.` : `${visuals.userTag(member.user)} no tiene advertencias activas.`, {
      banner: false,
      thumbnail: visuals.memberAvatar(member.user),
      fields: lines.length ? [{ name: "Historial (ultimas 10)", value: lines.join("\n") }] : [],
    }));
  },
};
