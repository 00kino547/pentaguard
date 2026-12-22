const { EmbedBuilder } = require("discord.js");
const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "botinfo",
  aliases: ["about", "info-bot"],
  description: "Muestra informacion del bot.",
  guildOnly: false,
  async execute(ctx) {
    const embed = new EmbedBuilder()
      .setTitle("Bot Info")
      .setColor(0x3498db)
      .addFields(
        { name: "Bot", value: `${ctx.client.user.tag} (${ctx.client.user.id})`, inline: true },
        { name: "Uptime", value: formatDuration(ctx.client.uptime || 0), inline: true },
        { name: "Guilds", value: String(ctx.client.guilds.cache.size), inline: true },
        { name: "Usuarios (cache)", value: String(ctx.client.users.cache.size), inline: true },
        {
          name: "Comandos slash",
          value: String([...ctx.slashCommands.values()].filter((c) => c.category !== "bad").length),
          inline: true,
        },
        { name: "Comandos prefijo", value: String(ctx.safeCommands.size), inline: true }
      )
      .setTimestamp(new Date());
    return ctx.reply({ embeds: [embed] });
  },
};
