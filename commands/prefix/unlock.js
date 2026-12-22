module.exports = {
  name: "unlock",
  description: "Desbloquea el canal para @everyone.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    try {
      const everyone = ctx.guild.roles.everyone;
      await ctx.channel.permissionOverwrites.edit(everyone, { SendMessages: null }, { reason: `Unlock por ${ctx.user.tag}` });
      return ctx.reply("Canal desbloqueado para @everyone.");
    } catch (error) {
      ctx.logger.error("unlock fallo", { error: error.message });
      return ctx.reply("No pude desbloquear el canal.");
    }
  },
};
