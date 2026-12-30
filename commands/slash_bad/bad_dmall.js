const { defer, progress, finish } = require("./_shared");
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
    const startedAt = Date.now();
    await defer(ctx);
    const text = String(ctx.getString("mensaje", true) || "").trim();
    ctx.logger.warn("slash bad:dmall ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await progress(ctx, "Envio masivo de DMs", "Enviando mensajes directos a los miembros no-bot del servidor.", [
      { name: "Mensaje", value: text.slice(0, 200) || "(vacio)", inline: false },
    ]);

    const result = await broadcastDm({
      guild: ctx.guild,
      text,
      repeats: 1,
      logger: ctx.logger,
      label: "slash_bad_dmall",
    });
    if (result.skipped) {
      return finish(ctx, `Envio omitido: ${result.reason}.`, { kind: "warning", title: "Envio de DMs omitido" });
    }
    return finish(ctx, "Envio masivo de DMs finalizado.", {
      title: "Resumen de DMs",
      fields: [
        { name: "Enviados", value: String(result.sent), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
