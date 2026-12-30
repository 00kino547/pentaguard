const { MessageFlags } = require("discord.js");
module.exports = {
  name: "bad_off",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: false,
  ownerOnly: true,
  async execute(ctx) {
    ctx.logger.warn("slash bad:off ejecutado", {
      by: ctx.user.id,
      guild: ctx.guild ? ctx.guild.id : null,
    });

    await ctx.reply({ content: "Apagando bot...", flags: MessageFlags.Ephemeral }).catch(() => null);

    try {
      ctx.client.destroy();
    } finally {
      process.exit(0);
    }
  },
};
