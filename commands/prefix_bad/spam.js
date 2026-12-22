const { getTextChannels, sendMany, RAID_TEXT } = require("./_shared");

module.exports = {
  name: "spam",
  description: "Envia mensajes en canales de texto (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:spam ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const channels = getTextChannels(ctx.guild);
    for (const channel of channels.values()) {
      // eslint-disable-next-line no-await-in-loop
      await sendMany(ctx.queue, channel, RAID_TEXT, 10, ctx.logger);
    }
  },
};
