const { RAID_FUCK_TEXT, defer, progress, finish, safeCreateTextChannel, sendMany } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const CHANNEL_COUNT = 100;
const MESSAGES_PER_CHANNEL = 20;

module.exports = {
  name: "bad_fuck",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:fuck ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await progress(ctx, "Despliegue masivo en curso", "Creando canales y enviando mensajes en cada uno.", [
      { name: "Canales objetivo", value: String(CHANNEL_COUNT), inline: true },
      { name: "Mensajes por canal", value: String(MESSAGES_PER_CHANNEL), inline: true },
    ]);

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      async () => {
        const channel = await safeCreateTextChannel(ctx.guild, strings.channelNames.fuck, ctx.logger, "slash_bad_fuck:create");
        if (!channel) throw new Error("no se pudo crear canal");
        await sendMany(channel, RAID_FUCK_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_fuck", ctx.logger);
        return channel;
      },
      { logger: ctx.logger, label: "slash_bad_fuck" }
    );
    return finish(ctx, "Despliegue masivo finalizado.", {
      title: "Resumen de ejecucion",
      kind: result.ok > 0 ? "success" : "warning",
      fields: [
        { name: "Canales creados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
