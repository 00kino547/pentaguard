const { EmbedBuilder } = require("discord.js");
const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "health",
  aliases: ["status"],
  description: "Muestra estado del bot y de la cola.",
  guildOnly: false,
  async execute(ctx) {
    const mem = process.memoryUsage();
    const stats = ctx.store.stats();
    const embed = new EmbedBuilder()
      .setTitle("Health")
      .setColor(0x2ecc71)
      .addFields(
        { name: "Uptime", value: formatDuration(ctx.client.uptime || 0), inline: true },
        { name: "Ping API", value: `${Math.round(ctx.client.ws.ping)}ms`, inline: true },
        { name: "Guilds", value: String(ctx.client.guilds.cache.size), inline: true },
        { name: "Cola", value: `pendientes/activas: ${ctx.queue.size()} (c=${ctx.queue.concurrency}, delay=${ctx.queue.minIntervalMs}ms)`, inline: false },
        { name: "Persistencia", value: `guilds=${stats.guilds} users=${stats.users} warnings=${stats.warnings} modlog=${stats.modlog}`, inline: false },
        { name: "Memoria RSS", value: `${Math.round(mem.rss / 1024 / 1024)} MB`, inline: true },
        { name: "Modo seguro", value: (ctx.config.safeMode || ctx.config.disableBadCommands) ? "ON" : "OFF", inline: true }
      )
      .setTimestamp(new Date());
    return ctx.reply({ embeds: [embed] });
  },
};
