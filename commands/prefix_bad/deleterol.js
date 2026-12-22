module.exports = {
  name: "deleterol",
  description: "Elimina roles que el bot pueda borrar (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:deleterol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const roles = ctx.guild.roles.cache.filter(
      (role) => role.editable && role.id !== ctx.guild.id
    );
    const results = await Promise.all(
      Array.from(roles.values()).map((role) =>
        ctx.queue.push(
          () =>
            role
              .delete("Penta Guard deleterol")
              .then(() => true)
              .catch((e) => {
                ctx.logger.warn("deleterol fallo", { role: role.id, error: e.message });
                return false;
              }),
          { label: `deleterol:${role.id}` }
        )
      )
    );
    const deleted = results.filter(Boolean).length;
    ctx.logger.info("deleterol completado", { deleted });
    return null;
  },
};
