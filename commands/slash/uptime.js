const { formatDuration } = require("../../src/utils/common");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "uptime",
  description: "Muestra el tiempo activo del bot.",
  async execute(ctx) {
    const since = ctx.client.readyAt ? visuals.formatDate(ctx.client.readyAt) : visuals.LABELS.unknown;
    return ctx.reply(
      visuals.info(ctx, "Tiempo activo", `En linea desde ${since}.`, {
        banner: false,
        fields: [
          { name: "Uptime", value: `\`${formatDuration(ctx.client.uptime || 0)}\``, inline: true },
          { name: "Ping API", value: `\`${Math.round(ctx.client.ws.ping || 0)}ms\``, inline: true },
        ],
      })
    );
  },
};
