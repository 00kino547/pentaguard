const { RAID_IMAGE, defer, finish } = require("./_shared");

module.exports = {
  name: "bad_server",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  botPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:server ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await ctx.queue.push(
      () =>
        ctx.guild.setName("Raided by Penta Guard.").catch((error) => {
          ctx.logger.warn("slash bad:server name fallo", { error: error.message });
        }),
      { label: "slash_bad_server:name" }
    );

    await ctx.queue.push(
      () =>
        ctx.guild.setIcon(RAID_IMAGE).catch((error) => {
          ctx.logger.warn("slash bad:server icon fallo", { error: error.message });
        }),
      { label: "slash_bad_server:icon" }
    );

    return finish(ctx, "bad_server completado.");
  },
};
