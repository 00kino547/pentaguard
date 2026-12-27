const { RAID_TEXT, defer, finish, getTextChannels, spamChannels } = require("./_shared");

const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "bad_spam",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:spam ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    if (channels.length === 0) return finish(ctx, "bad_spam: sin canales de texto.");

    const result = await spamChannels(channels, RAID_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_spam", ctx.logger);
    return finish(
      ctx,
      `bad_spam completado. Canales: ${channels.length}. Enviados: ${result.ok}. Fallidos: ${result.failed}.`
    );
  },
};
