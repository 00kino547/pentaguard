const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { caseFields } = require("../../src/utils/modCases");

module.exports = {
  name: "case",
  description: "Muestra el detalle de un caso de moderacion.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "id", description: "Numero o ID del caso", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const record = ctx.store.getCase(ctx.guild.id, ctx.getString("id", true));
    if (!record) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Caso no encontrado."));

    return ctx.reply(
      visuals.makeEmbedPayload(ctx, {
        kind: "info",
        title: `Caso #${record.id} · ${record.type}`,
        fields: [
          ...caseFields(record),
          { name: "Fecha", value: visuals.formatDate(record.ts), inline: true },
        ],
        banner: false,
      })
    );
  },
};
