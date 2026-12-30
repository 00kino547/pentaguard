const { RAID_BYPASS_TEXT, defer, progress, finish, getTextChannels, spamChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "bad_bypass",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:bypass ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    await progress(ctx, "Renombrado y envio en curso", "Renombrando canales de texto y enviando mensajes.", [
      { name: "Canales objetivo", value: String(channels.length), inline: true },
    ]);
    const rename = await runBounded(channels, (channel) => channel.setName(strings.channelNames.bypass), {
      logger: ctx.logger,
      label: "slash_bad_bypass:rename",
    });
    if (channels.length > 0) {
      await spamChannels(channels, RAID_BYPASS_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_bypass", ctx.logger);
    }
    return finish(ctx, "Proceso completado en los canales de texto.", {
      title: "Resumen de ejecucion",
      fields: [
        { name: "Canales renombrados", value: `${rename.ok}/${channels.length}`, inline: true },
        { name: "Mensajes por canal", value: String(MESSAGES_PER_CHANNEL), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
