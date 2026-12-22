module.exports = {
  name: "unban",
  description: "Desbanea un usuario por ID.",
  options: [
    { name: "id", description: "ID del usuario", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.BanMembers)) return ctx.reply({ content: "Te falta permiso: BAN_MEMBERS", ephemeral: true });
    const id = String(ctx.getString("id", true) || "").trim();
    const reason = String(ctx.getString("razon") || `Unban por ${ctx.user.tag}`);
    try {
      const user = await ctx.client.users.fetch(id);
      await ctx.guild.members.unban(user.id, reason);
      return ctx.reply({ content: `Desbaneado: ${user.tag} (${user.id})` });
    } catch (error) {
      ctx.logger.error("slash unban fallo", { error: error.message });
      return ctx.reply({ content: "No pude desbanear ese ID.", ephemeral: true });
    }
  },
};
