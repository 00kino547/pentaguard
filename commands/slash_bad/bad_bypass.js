const { RAID_BYPASS_TEXT, defer, finish, getTextChannels, sendMany } = require("./_shared");

module.exports = {
  name: "bad_bypass",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS", "SEND_MESSAGES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:bypass ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    await Promise.all(
      channels.map(async (channel) => {
        await ctx.queue.push(
          () =>
            channel.setName("bypassed-by-penta-guard").catch((error) => {
              ctx.logger.warn("slash bad:bypass rename fallo", { id: channel.id, error: error.message });
              return null;
            }),
          { label: `slash_bad_bypass:rename:${channel.id}` }
        );
        await sendMany(ctx.queue, channel, RAID_BYPASS_TEXT, 10, "slash_bad_bypass");
      })
    );

    return finish(ctx, `bad_bypass completado. Canales: ${channels.length}.`);
  },
};
