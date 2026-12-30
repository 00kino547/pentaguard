const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { activeWarnings } = require("../../src/utils/modCases");

module.exports = {
  name: "warnings",
  description: "Muestra advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "usuario", description: "Usuario a consultar", type: 6, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario") || ctx.user;
    const warns = activeWarnings(ctx.store, ctx.guild.id, user.id);
    const lines = warns.slice(-10).map((w, i) =>
      `${i + 1}. ${visuals.formatDate(w.ts)} · ${visuals.truncate(w.reason, 180)} · ${w.moderatorTag || w.moderatorId || visuals.LABELS.unknown}`
    );
    return ctx.reply(
      visuals.info(ctx, "Advertencias", warns.length ? `${visuals.userTag(user)} tiene **${warns.length}** advertencias activas.` : `${visuals.userTag(user)} no tiene advertencias activas.`, {
        banner: false,
        thumbnail: visuals.memberAvatar(user),
        fields: lines.length ? [{ name: "Historial (ultimas 10)", value: lines.join("\n") }] : [],
      })
    );
  },
};
