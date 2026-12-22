const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "uptime",
  aliases: ["up"],
  description: "Muestra el tiempo activo del bot.",
  guildOnly: false,
  async execute(ctx) {
    return ctx.reply(`Uptime: **${formatDuration(ctx.client.uptime || 0)}**`);
  },
};
