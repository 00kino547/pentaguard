const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "role",
  description: "Agrega o quita un rol a un usuario.",
  options: [
    { name: "accion", description: "add o remove", type: 3, required: true, choices: [{ name: "add", value: "add" }, { name: "remove", value: "remove" }] },
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "rol", description: "Rol", type: 8, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageRoles)) return ctx.reply({ content: "Te falta permiso: MANAGE_ROLES", ephemeral: true });
    const action = String(ctx.getOption("accion"));
    const userId = String(ctx.getOption("usuario"));
    const roleId = String(ctx.getOption("rol"));
    const member = await ctx.guild.members.fetch(userId).catch(() => null);
    const role = ctx.guild.roles.cache.get(roleId);
    if (!member || !role) return ctx.reply({ content: "No encontre usuario o rol.", ephemeral: true });
    if (!role.editable) return ctx.reply({ content: "No puedo gestionar ese rol.", ephemeral: true });
    try {
      if (action === "add") {
        await member.roles.add(role, `Role add por ${ctx.user.tag}`);
        return ctx.reply({ content: `Rol agregado a ${member.user.tag}: ${role.name}` });
      }
      await member.roles.remove(role, `Role remove por ${ctx.user.tag}`);
      return ctx.reply({ content: `Rol quitado a ${member.user.tag}: ${role.name}` });
    } catch (error) {
      ctx.logger.error("slash role fallo", { error: error.message });
      return ctx.reply({ content: "No pude modificar roles.", ephemeral: true });
    }
  },
};
