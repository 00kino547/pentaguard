const { formatDuration } = require("../../src/utils/common");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "health",
  aliases: ["status"],
  description: "Muestra estado del bot y de la cola.",
  guildOnly: false,
  async execute(ctx) {
    const mem = process.memoryUsage();
    const stats = ctx.store.stats();
    const safeMode = Boolean(ctx.config.safeMode || ctx.config.disableBadCommands);
    return ctx.reply(
      visuals.info(ctx, "Estado del sistema", "Diagnostico en tiempo real del servicio.", {
        banner: true,
        fields: [
          { name: "Uptime", value: formatDuration(ctx.client.uptime || 0), inline: true },
          { name: "Ping API", value: `${Math.round(ctx.client.ws.ping || 0)}ms`, inline: true },
          { name: "Servidores", value: visuals.inlineCode(ctx.client.guilds.cache.size), inline: true },
          { name: "Cola de tareas", value: `${ctx.queue.size()} items · concurrencia ${ctx.queue.concurrency} · intervalo ${ctx.queue.minIntervalMs}ms`, inline: false },
          { name: "Persistencia", value: `guilds=${stats.guilds} · users=${stats.users} · warnings=${stats.warnings} · modlog=${stats.modlog}`, inline: false },
          { name: "Memoria RSS", value: `${Math.round(mem.rss / 1024 / 1024)} MB`, inline: true },
          { name: "Modo seguro", value: safeMode ? "ACTIVO" : "INACTIVO", inline: true },
          { name: "Version", value: visuals.inlineCode(visuals.versionText()), inline: true },
        ],
      })
    );
  },
};
