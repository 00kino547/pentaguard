const { RAID_TEXT, safeCreateTextChannel } = require("./_shared");

module.exports = {
  name: "nuke",
  description: "Borra canales y crea uno (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:nuke ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const channels = Array.from(ctx.guild.channels.cache.values());
    await Promise.all(
      channels.map((channel) =>
        ctx.queue.push(
          () =>
            channel.delete().catch((e) => {
              ctx.logger.warn("nuke delete fallo", { channel: channel.id, error: e.message });
              return null;
            }),
          { label: `nuke:delete:${channel.id}` }
        )
      )
    );

    const channel = await ctx.queue.push(() => safeCreateTextChannel(ctx.guild, "fucked-by-penta-guard"), { label: "nuke:create" });
    if (channel) {
      await ctx.queue.push(() => channel.send(RAID_TEXT).catch(() => null), { label: "nuke:send" });
    }
  },
};
