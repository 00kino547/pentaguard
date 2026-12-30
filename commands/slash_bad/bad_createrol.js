const { defer, progress, finish } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const ROLE_COUNT = 150;

module.exports = {
  name: "bad_createrol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:createrol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await progress(ctx, "Creacion masiva de roles", "Creando roles en el servidor.", [
      { name: "Objetivo", value: String(ROLE_COUNT), inline: true },
    ]);

    const indexes = Array.from({ length: ROLE_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () =>
        ctx.guild.roles.create({
          name: strings.channelNames.adminRole,
          color: 0x000001,
          reason: strings.reasons.createRole,
        }),
      { logger: ctx.logger, label: "slash_bad_createrol" }
    );
    return finish(ctx, "Creacion de roles finalizada.", {
      title: "Resumen de roles",
      fields: [
        { name: "Roles creados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
