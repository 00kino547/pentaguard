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
    let deleted = 0;
    for (const role of roles.values()) {
      // eslint-disable-next-line no-await-in-loop
      const ok = await ctx.queue.push(
        () =>
          role.delete("Penta Guard deleterol").then(() => true).catch((e) => {
            ctx.logger.warn("deleterol fallo", { role: role.id, error: e.message });
            return false;
          }),
        { label: `deleterol:${role.id}` }
      );
      if (ok) deleted += 1;
    }
    ctx.logger.info("deleterol completado", { deleted });
    return null;
  },
};
