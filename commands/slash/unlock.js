const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "unlock",
  description: "Desbloquea el canal para @everyone.",
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageChannels)) return ctx.reply({ content: "Te falta permiso: MANAGE_CHANNELS", ephemeral: true });
    try {
      await ctx.channel.updateOverwrite(ctx.guild.roles.everyone, { SEND_MESSAGES: null }, `Unlock por ${ctx.user.tag}`);
      return ctx.reply({ content: "Canal desbloqueado para @everyone." });
    } catch (error) {
      ctx.logger.error("slash unlock fallo", { error: error.message });
      return ctx.reply({ content: "No pude desbloquear el canal.", ephemeral: true });
    }
  },
};
