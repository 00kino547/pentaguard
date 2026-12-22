const { EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const { formatDuration } = require("../../src/utils/common");

module.exports = {
  name: "ping",
  description: "Muestra la latencia del bot.",
  async execute(ctx) {
    const api = Math.round(ctx.client.ws.ping);
    return ctx.reply({ content: `Pong! API: ${api}ms` });
  },
};
