module.exports = {
  name: "lock",
  description: "Bloquea el canal para @everyone.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    try {
      const everyone = ctx.guild.roles.everyone;
      await ctx.channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason: `Lock por ${ctx.user.tag}` });
      return ctx.reply("Canal bloqueado para @everyone.");
    } catch (error) {
      ctx.logger.error("lock fallo", { error: error.message });
      return ctx.reply("No pude bloquear el canal.");
    }
  },
};
