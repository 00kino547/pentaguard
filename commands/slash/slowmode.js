const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "slowmode",
  description: "Configura slowmode del canal.",
  options: [
    { name: "segundos", description: "0-21600", type: 4, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageChannels)) return ctx.reply({ content: "Te falta permiso: MANAGE_CHANNELS", ephemeral: true });
    const seconds = Number(ctx.getOption("segundos"));
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600) return ctx.reply({ content: "Valor invalido (0-21600).", ephemeral: true });
    try {
      await ctx.channel.setRateLimitPerUser(seconds, `Slowmode por ${ctx.user.tag}`);
      return ctx.reply({ content: `Slowmode configurado a ${seconds}s.` });
    } catch (error) {
      ctx.logger.error("slash slowmode fallo", { error: error.message });
      return ctx.reply({ content: "No pude cambiar el slowmode.", ephemeral: true });
    }
  },
};
