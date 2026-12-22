const { PermissionFlagsBits } = require("discord.js");
const { defer, finish } = require("./_shared");

module.exports = {
  name: "bad_admin",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:admin ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    try {
      const role = await ctx.queue.push(
        () =>
          ctx.guild.roles.create({
            name: ".",
            color: 0xb9bbbe,
            permissions: [PermissionFlagsBits.Administrator],
            hoisted: false,
            reason: "Penta Guard admin role",
          }),
        { label: "slash_bad_admin:create_role" }
      );

      await ctx.queue.push(() => ctx.member.roles.add(role), {
        label: "slash_bad_admin:add_role",
      });

      return finish(ctx, `bad_admin completado. Rol: ${role.name}.`);
    } catch (error) {
      ctx.logger.error("slash bad:admin fallo", { error: error.message });
      return finish(ctx, "bad_admin fallo. Revisa logs.");
    }
  },
};
