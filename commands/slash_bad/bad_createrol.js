const { defer, finish } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

const ROLE_COUNT = 150;

module.exports = {
  name: "bad_createrol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:createrol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const indexes = Array.from({ length: ROLE_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () =>
        ctx.guild.roles.create({
          name: "raided-by-pentaguard",
          color: 0x000001,
          reason: "raided by penta guard",
        }),
      { logger: ctx.logger, label: "slash_bad_createrol" }
    );
    return finish(ctx, `bad_createrol completado. Roles creados: ${result.ok}.`);
  },
};
