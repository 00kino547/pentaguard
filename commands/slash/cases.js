const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "cases",
  description: "Lista casos recientes de moderacion.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "usuario", description: "Filtrar por usuario", type: 6, required: false },
    { name: "tipo", description: "Filtrar por tipo (ban, kick, warn...)", type: 3, required: false },
    { name: "limite", description: "Cantidad (1-25)", type: 4, required: false, min_value: 1, max_value: 25 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", false);
    const type = ctx.getString("tipo", false);
    const limit = Math.max(1, Math.min(25, Number(ctx.getInteger("limite", false)) || 10));
    const records = ctx.store.listCases(ctx.guild.id, { userId: user && user.id, type, limit });
    const lines = records.map((c) =>
      `**#${c.id}** · ${c.type} · ${c.userId ? `<@${c.userId}>` : visuals.LABELS.unknown} · ${visuals.truncate(c.reason || visuals.LABELS.none, 100)} · ${visuals.formatDate(c.ts)}`
    );

    return ctx.reply(
      visuals.info(ctx, "Casos de moderacion", records.length ? `Ultimos **${records.length}** casos.` : "No hay casos que coincidan.", {
        ephemeral: true,
        banner: false,
        fields: lines.length ? [{ name: "Historial", value: lines.join("\n") }] : [],
      })
    );
  },
};
