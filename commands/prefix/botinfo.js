const { formatDuration } = require("../../src/utils/common");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "botinfo",
  aliases: ["about", "info-bot"],
  description: "Muestra informacion del bot.",
  guildOnly: false,
  async execute(ctx) {
    const bot = ctx.client.user;
    return ctx.reply(
      visuals.info(ctx, visuals.TITLES.botInfo, `${visuals.BRAND.name} · ${visuals.BRAND.tagline}.`, {
        banner: true,
        thumbnail: bot && bot.displayAvatarURL ? bot.displayAvatarURL({ size: 256 }) : visuals.BRAND.iconUrl,
        fields: [
          { name: "Bot", value: bot ? `${bot.tag} (${visuals.inlineCode(bot.id)})` : visuals.LABELS.unknown, inline: true },
          { name: "Version", value: visuals.inlineCode(visuals.versionText()), inline: true },
          { name: "Uptime", value: formatDuration(ctx.client.uptime || 0), inline: true },
          { name: "Servidores", value: visuals.inlineCode(ctx.client.guilds.cache.size), inline: true },
          { name: "Usuarios (cache)", value: visuals.inlineCode(ctx.client.users.cache.size), inline: true },
          { name: "Ping API", value: `${Math.round(ctx.client.ws.ping || 0)}ms`, inline: true },
        ],
      })
    );
  },
};
