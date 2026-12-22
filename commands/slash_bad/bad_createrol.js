const { defer, finish } = require("./_shared");

module.exports = {
  name: "bad_createrol",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:createrol ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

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
            .catch((error) => {
              ctx.logger.warn("slash bad:createrol fallo", { error: error.message });
              return null;
            }),
        { label: `slash_bad_createrol:${i}` }
      );
      if (!role) break;
      created += 1;
    }

    return finish(ctx, `bad_createrol completado. Roles creados: ${created}.`);
  },
};
