const { RAID_TEXT, defer, finish, getTextChannels, sendMany } = require("./_shared");

module.exports = {
  name: "bad_spam",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  botPerms: ["SEND_MESSAGES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:spam ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    for (const channel of channels) {
      // eslint-disable-next-line no-await-in-loop
      await sendMany(ctx.queue, channel, RAID_TEXT, 10, "slash_bad_spam");
    }

    return finish(ctx, `bad_spam completado. Canales: ${channels.length}.`);
  },
};
