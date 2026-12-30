const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "deleterol",
  description: "Elimina roles que el bot pueda borrar (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:deleterol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const roles = Array.from(
      ctx.guild.roles.cache.filter((role) => role.editable && role.id !== ctx.guild.id).values()
    );
    const result = await runBounded(roles, (role) => role.delete(strings.reasons.deleterol), {
      logger: ctx.logger,
      label: "deleterol",
    });
    ctx.logger.info("deleterol completado", { deleted: result.ok, failed: result.failed });
    return null;
  },
};
