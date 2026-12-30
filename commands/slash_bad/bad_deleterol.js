const { defer, progress, finish } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_deleterol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:deleterol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const roles = Array.from(
      ctx.guild.roles.cache.filter((role) => role.editable && role.id !== ctx.guild.id).values()
    );
    await progress(ctx, "Eliminacion de roles en curso", "Eliminando roles gestionables del servidor.", [
      { name: "Roles gestionables", value: String(roles.length), inline: true },
    ]);
    const result = await runBounded(roles, (role) => role.delete(strings.reasons.deleterol), {
      logger: ctx.logger,
      label: "slash_bad_deleterol",
    });
    return finish(ctx, "Eliminacion de roles finalizada.", {
      title: "Resumen de roles",
      fields: [
        { name: "Eliminados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
