const { ChannelType } = require("discord.js");
const { defer, finish, queuedDeleteChannels } = require("./_shared");

module.exports = {
  name: "bad_start",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:start ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await queuedDeleteChannels(ctx.queue, channels, ctx.logger, "slash_bad_start");

    let created = 0;
    for (let i = 0; i < 50; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const channel = await ctx.queue.push(
        () =>
          ctx.guild.channels
            .create({ name: "raidedbypentaguard", type: ChannelType.GuildText })
            .catch((error) => {
              ctx.logger.warn("slash bad:start create fallo", { error: error.message });
              return null;
            }),
        { label: `slash_bad_start:create:${i}` }
      );
      if (channel) created += 1;
    }

    return finish(ctx, `bad_start completado. Canales creados: ${created}.`);
  },
};
