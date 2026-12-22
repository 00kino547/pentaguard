const { EmbedBuilder } = require("discord.js");
const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "botinfo",
  description: "Muestra informacion del bot.",
  async execute(ctx) {
    const embed = new EmbedBuilder()
      .setTitle("Bot Info")
      .setColor(0x3498db)
      .addFields(
        { name: "Bot", value: `${ctx.client.user.tag} (${ctx.client.user.id})`, inline: true },
        { name: "Uptime", value: formatDuration(ctx.client.uptime || 0), inline: true },
        { name: "Guilds", value: String(ctx.client.guilds.cache.size), inline: true },
        { name: "Usuarios (cache)", value: String(ctx.client.users.cache.size), inline: true }
      )
      .setTimestamp(new Date());
    return ctx.reply({ embeds: [embed] });
  },
};
