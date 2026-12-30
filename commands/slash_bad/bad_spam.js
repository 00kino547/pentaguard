const { RAID_TEXT, defer, progress, finish, getTextChannels, spamChannels } = require("./_shared");

const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "bad_spam",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:spam ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    await progress(ctx, "Envio masivo", "Preparando envio de mensajes en canales de texto.", [
      { name: "Canales de texto", value: String(channels.length), inline: true },
      { name: "Por canal", value: String(MESSAGES_PER_CHANNEL), inline: true },
    ]);
    if (channels.length === 0) return finish(ctx, "No hay canales de texto disponibles.", { kind: "danger" });

    const result = await spamChannels(channels, RAID_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_spam", ctx.logger);
    return finish(ctx, "Envio masivo finalizado.", {
      title: "Resumen de envio",
      fields: [
        { name: "Canales", value: String(channels.length), inline: true },
        { name: "Enviados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
