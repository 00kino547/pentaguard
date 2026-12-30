const { PermissionFlagsBits, MessageFlags } = require("discord.js");
const { getMember, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "role",
  description: "Agrega o quita un rol a un usuario.",
  options: [
    { name: "accion", description: "add o remove", type: 3, required: true, choices: [{ name: "add", value: "add" }, { name: "remove", value: "remove" }] },
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "rol", description: "Rol", type: 8, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageRoles)) return ctx.reply({ content: "Te falta permiso: MANAGE_ROLES", flags: MessageFlags.Ephemeral });
    const action = String(ctx.getOption("accion"));
    const userId = String(ctx.getOption("usuario"));
    const roleId = String(ctx.getOption("rol"));
    const member = await getMember(ctx.guild, userId, { logger: ctx.logger });
    const role = ctx.guild.roles.cache.get(roleId);
    if (!member || !role) return ctx.reply({ content: "No encontre usuario o rol.", flags: MessageFlags.Ephemeral });
    if (!role.editable) return ctx.reply({ content: "No puedo gestionar ese rol.", flags: MessageFlags.Ephemeral });

    const result = await safeRun(
      () =>
        action === "add"
          ? member.roles.add(role, `Role add por ${ctx.user.tag}`).then(() => true)
          : member.roles.remove(role, `Role remove por ${ctx.user.tag}`).then(() => true),
      { logger: ctx.logger, label: "slash:role" }
    );
    return result
      ? ctx.reply({ content: `Rol ${action === "add" ? "agregado" : "quitado"} a ${member.user.tag}: ${role.name}` })
      : ctx.reply({ content: "No pude modificar roles.", flags: MessageFlags.Ephemeral });
  },
};
