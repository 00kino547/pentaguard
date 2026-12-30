const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

function topLines(map, limit = 8) {
  return Object.entries(map || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k, v]) => `**${k}**: ${v}`)
    .join("\n") || "Sin datos";
}

module.exports = {
  name: "modstats",
  description: "Resumen de acciones de moderacion por tipo y moderador.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "dias", description: "Ventana en dias (1-365, default 30)", type: 4, required: false, min_value: 1, max_value: 365 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const days = Math.max(1, Math.min(365, Number(ctx.getInteger("dias", false)) || 30));
    const stats = ctx.store.caseStats(ctx.guild.id, days);
    return ctx.reply(
      visuals.info(ctx, "Estadisticas de moderacion", `Resumen de los ultimos **${stats.days}** dias.`, {
        banner: true,
        fields: [
          { name: "Casos en ventana", value: visuals.inlineCode(stats.total), inline: true },
          { name: "Casos totales", value: visuals.inlineCode(stats.allTime), inline: true },
          { name: "Por tipo", value: topLines(stats.byType), inline: false },
          { name: "Por moderador", value: topLines(stats.byModerator), inline: false },
        ],
      })
    );
  },
};
