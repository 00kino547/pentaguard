const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "nick",
  description: "Cambia el apodo de un usuario.",
  options: [
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "apodo", description: "Nuevo apodo (usa 'clear' para limpiar)", type: 3, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageNicknames)) return ctx.reply({ content: "Te falta permiso: MANAGE_NICKNAMES", ephemeral: true });
    const userId = String(ctx.getOption("usuario"));
    const nick = String(ctx.getOption("apodo") || "").trim();
    const member = await ctx.guild.members.fetch(userId).catch(() => null);
    if (!member) return ctx.reply({ content: "No encontre al usuario.", ephemeral: true });
    try {
      await member.setNickname(nick.toLowerCase() === "clear" ? null : nick.slice(0, 32), `Nick por ${ctx.user.tag}`);
      return ctx.reply({ content: `Apodo actualizado para ${member.user.tag}.` });
    } catch (error) {
      ctx.logger.error("slash nick fallo", { error: error.message });
      return ctx.reply({ content: "No pude cambiar el apodo.", ephemeral: true });
    }
  },
};
