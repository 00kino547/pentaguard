const { defer, finish } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

module.exports = {
  name: "bad_deleterol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:deleterol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const roles = Array.from(
      ctx.guild.roles.cache.filter((role) => role.editable && role.id !== ctx.guild.id).values()
    );
    const result = await runBounded(roles, (role) => role.delete("Penta Guard deleterol"), {
      logger: ctx.logger,
      label: "slash_bad_deleterol",
    });
    return finish(ctx, `bad_deleterol completado. Roles eliminados: ${result.ok}.`);
  },
};
