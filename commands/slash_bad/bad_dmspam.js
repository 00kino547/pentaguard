const { defer, progress, finish } = require("./_shared");
const { broadcastDm, MAX_REPEATS } = require("../../src/utils/dmBroadcast");

const DEFAULT_REPEATS = 10;

module.exports = {
  name: "bad_dmspam",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  options: [
    { name: "mensaje", description: "Mensaje", type: 3, required: true },
    { name: "veces", description: "Repeticiones", type: 4, required: false, min_value: 1, max_value: MAX_REPEATS },
  ],
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    const text = String(ctx.getString("mensaje", true) || "").trim();
    const rawRepeats = Number(ctx.getInteger("veces", false));
    const repeats = Number.isFinite(rawRepeats) && rawRepeats > 0
      ? Math.min(MAX_REPEATS, Math.floor(rawRepeats))
      : DEFAULT_REPEATS;

    ctx.logger.warn("slash bad:dmspam ejecutado", {
      guild: ctx.guild.id,
      by: ctx.user.id,
      repeats,
    });

    await progress(ctx, "Envio masivo de DMs en curso", "Enviando repeticiones de mensajes directos.", [
      { name: "Repeticiones", value: String(repeats), inline: true },
      { name: "Mensaje", value: text.slice(0, 180) || "(vacio)", inline: false },
    ]);

    const result = await broadcastDm({
      guild: ctx.guild,
      text,
      repeats,
      logger: ctx.logger,
      label: "slash_bad_dmspam",
    });
    if (result.skipped) {
      return finish(ctx, `Envio omitido: ${result.reason}.`, { kind: "warning", title: "Envio de DMs omitido" });
    }
    return finish(ctx, "Secuencia de DMs finalizada.", {
      title: "Resumen de DMs",
      fields: [
        { name: "Enviados", value: String(result.sent), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Repeticiones", value: String(result.repeats), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
