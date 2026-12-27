const { runBounded } = require("../../src/utils/apiSafe");

const ROLE_COUNT = 150;

module.exports = {
  name: "createrol",
  description: "Crea roles (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:createrol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const indexes = Array.from({ length: ROLE_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () =>
        ctx.guild.roles.create({
          name: "raided-by-pentaguard",
          color: 0x000001,
          reason: "raided by penta guard",
        }),
      { logger: ctx.logger, label: "createrol" }
    );
    ctx.logger.info("createrol completado", { created: result.ok, failed: result.failed });
    return null;
  },
};
