const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "uptime",
  description: "Muestra el tiempo activo del bot.",
  async execute(ctx) {
    return ctx.reply({ content: `Uptime: **${formatDuration(ctx.client.uptime || 0)}**` });
  },
};
