module.exports = {
  name: "ban",
  description: "Banea a un miembro.",
  options: [
    { name: "usuario", description: "Miembro a banear", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.BanMembers)) return ctx.reply({ content: "Te falta permiso: BAN_MEMBERS", ephemeral: true });
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Ban por ${ctx.user.tag}`);
    const member = await ctx.guild.members.fetch(user.id).catch(() => null);
    if (!member) return ctx.reply({ content: "No encontre al miembro.", ephemeral: true });
    if (!member.bannable) return ctx.reply({ content: "No puedo banear a ese miembro.", ephemeral: true });
    try {
      await member.ban({ reason });
      return ctx.reply({ content: `Baneado: ${member.user.tag}` });
    } catch (error) {
      ctx.logger.error("slash ban fallo", { error: error.message });
      return ctx.reply({ content: "No pude banear al miembro.", ephemeral: true });
    }
  },
};
