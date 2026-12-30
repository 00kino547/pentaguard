const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "ping",
  description: "Muestra la latencia del bot.",
  async execute(ctx) {
    const api = Math.round(ctx.client.ws.ping || 0);
    const quality = api < 80 ? "Excelente" : api < 180 ? "Estable" : "Elevada";
    return ctx.reply(
      visuals.info(ctx, visuals.TITLES.info, `**Pong!** Latencia de la API: \`${api}ms\` · Estado: **${quality}**.`, {
        banner: false,
        thumbnail: ctx.client.user ? ctx.client.user.displayAvatarURL({ size: 128 }) : null,
        fields: [
          { name: "API Gateway", value: `\`${api}ms\``, inline: true },
          { name: "Uptime", value: `\`${Math.round((ctx.client.uptime || 0) / 1000)}s\``, inline: true },
        ],
      })
    );
  },
};
