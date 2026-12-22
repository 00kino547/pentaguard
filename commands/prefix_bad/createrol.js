module.exports = {
  name: "createrol",
  description: "Crea roles (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:createrol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    let created = 0;
    for (let i = 0; i < 150; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const role = await ctx.queue.push(
        () =>
          ctx.guild.roles
            .create({
              name: "raided-by-pentaguard",
              color: 0x000001,
              reason: "raided by penta guard",
            })
            .catch((e) => {
              ctx.logger.warn("createrol fallo", { error: e.message });
              return null;
            }),
        { label: `createrol:${i}` }
      );
      if (!role) break;
      created += 1;
    }
    ctx.logger.info("createrol completado", { created });
    return null;
  },
};
