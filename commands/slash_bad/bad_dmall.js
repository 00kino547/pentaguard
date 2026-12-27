const { defer, finish } = require("./_shared");
const { broadcastDm } = require("../../src/utils/dmBroadcast");

module.exports = {
  name: "bad_dmall",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  options: [
    { name: "mensaje", description: "Mensaje", type: 3, required: true },
  ],
  async execute(ctx) {
    await defer(ctx);
    const text = String(ctx.getString("mensaje", true) || "").trim();
    ctx.logger.warn("slash bad:dmall ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const result = await broadcastDm({
      guild: ctx.guild,
      text,
      repeats: 1,
      logger: ctx.logger,
      label: "slash_bad_dmall",
    });
    if (result.skipped) return finish(ctx, `bad_dmall: ${result.reason}.`);
    return finish(
      ctx,
      `bad_dmall completado. Enviados: ${result.sent}. Fallidos: ${result.failed}.`
    );
  },
};
