const { RAID_IMAGE } = require("../slash_bad/_shared");

module.exports = {
  name: "server",
  description: "Cambia nombre e icono del servidor (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  botPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:server ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await ctx.queue.push(
      () =>
        ctx.guild.setName("Raided by Penta Guard.").catch((e) => {
          ctx.logger.warn("server name fallo", { error: e.message });
        }),
      { label: "server:name" }
    );

    await ctx.queue.push(
      () =>
        ctx.guild.setIcon(RAID_IMAGE).catch((e) => {
          ctx.logger.warn("server icon fallo", { error: e.message });
        }),
      { label: "server:icon" }
    );

    ctx.logger.info("server completado");
    return null;
  },
};
