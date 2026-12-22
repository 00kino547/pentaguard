module.exports = {
  name: "kick",
  description: "Expulsa a un miembro.",
  options: [
    { name: "usuario", description: "Miembro a expulsar", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.KickMembers)) return ctx.reply({ content: "Te falta permiso: KICK_MEMBERS", ephemeral: true });
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Kick por ${ctx.user.tag}`);
    const member = await ctx.guild.members.fetch(user.id).catch(() => null);
    if (!member) return ctx.reply({ content: "No encontre al miembro.", ephemeral: true });
    if (!member.kickable) return ctx.reply({ content: "No puedo expulsar a ese miembro.", ephemeral: true });
    try {
      await member.kick(reason);
      return ctx.reply({ content: `Expulsado: ${member.user.tag}` });
    } catch (error) {
      ctx.logger.error("slash kick fallo", { error: error.message });
      return ctx.reply({ content: "No pude expulsar al miembro.", ephemeral: true });
    }
  },
};
