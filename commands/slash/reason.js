const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "reason",
  description: "Edita la razon de un caso existente.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "id", description: "ID del caso", type: 3, required: true },
    { name: "texto", description: "Nueva razon", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const record = ctx.store.updateCaseReason(ctx.guild.id, ctx.getString("id", true), ctx.getString("texto", true));
    if (!record) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Caso no encontrado."));
    ctx.store.addModlog(ctx.guild.id, {
      type: "case_reason_edit",
      caseId: record.id,
      moderatorId: ctx.user.id,
      reason: record.reason,
      ts: Date.now(),
    });
    return ctx.reply(visuals.success(ctx, `Razon del caso #${record.id} actualizada`, record.reason, {
      fields: [{ name: "Tipo", value: visuals.inlineCode(record.type), inline: true }],
    }));
  },
};
