const { defer, finish } = require("./_shared");

module.exports = {
  name: "bad_deleterol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:deleterol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const roles = ctx.guild.roles.cache.filter(
      (role) => role.editable && role.id !== ctx.guild.id
    );

    let deleted = 0;
    for (const role of roles.values()) {
      // eslint-disable-next-line no-await-in-loop
      const ok = await ctx.queue.push(
        () =>
          role.delete("Penta Guard deleterol").then(() => true).catch((error) => {
            ctx.logger.warn("slash bad:deleterol fallo", { id: role.id, error: error.message });
            return false;
          }),
        { label: `slash_bad_deleterol:${role.id}` }
      );
      if (ok) deleted += 1;
    }

    return finish(ctx, `bad_deleterol completado. Roles eliminados: ${deleted}.`);
  },
};
