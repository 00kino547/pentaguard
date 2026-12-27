const { defer, finish } = require("./_shared");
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

    const result = await broadcastDm({
      guild: ctx.guild,
      text,
      repeats,
      logger: ctx.logger,
      label: "slash_bad_dmspam",
    });
    if (result.skipped) return finish(ctx, `bad_dmspam: ${result.reason}.`);
    return finish(
      ctx,
      `bad_dmspam completado. Enviados: ${result.sent}. Fallidos: ${result.failed}. Repeticiones: ${result.repeats}.`
    );
  },
};
