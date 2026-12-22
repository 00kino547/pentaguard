const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "admin",
  description: "Crea un rol admin y lo asigna (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:admin ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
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
        { label: "admin:create-role" }
      );
      if (!role) {
        ctx.logger.error("admin fallo: no se creo el rol");
        return null;
      }
      await ctx.queue.push(() => ctx.member.roles.add(role), {
        label: "admin:add-role",
      });
      ctx.logger.info("admin completado", { role: role.id });
      return null;
    } catch (error) {
      ctx.logger.error("admin fallo", { error: error.message });
      return null;
    }
  },
};
