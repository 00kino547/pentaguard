const { getTextChannels, spamChannels, RAID_TEXT } = require("./_shared");

const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "spam",
  description: "Envia mensajes en canales de texto (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:spam ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    if (channels.length === 0) return null;

    await spamChannels(channels, RAID_TEXT, MESSAGES_PER_CHANNEL, "spam", ctx.logger);
    return null;
  },
};
