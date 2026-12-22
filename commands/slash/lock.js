const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "lock",
  description: "Bloquea el canal para @everyone.",
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageChannels)) return ctx.reply({ content: "Te falta permiso: MANAGE_CHANNELS", ephemeral: true });
    try {
      await ctx.channel.updateOverwrite(ctx.guild.roles.everyone, { SEND_MESSAGES: false }, `Lock por ${ctx.user.tag}`);
      return ctx.reply({ content: "Canal bloqueado para @everyone." });
    } catch (error) {
      ctx.logger.error("slash lock fallo", { error: error.message });
      return ctx.reply({ content: "No pude bloquear el canal.", ephemeral: true });
    }
  },
};
