const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild } = require("../../src/utils/safeCommand");

const TYPE_NAMES = {
  [ChannelType.GuildText]: "Texto",
  [ChannelType.GuildVoice]: "Voz",
  [ChannelType.GuildCategory]: "Categoria",
  [ChannelType.GuildAnnouncement]: "Anuncios",
  [ChannelType.GuildForum]: "Foro",
  [ChannelType.GuildStageVoice]: "Escenario",
};

module.exports = {
  name: "channelinfo",
  description: "Muestra informacion del canal actual o uno indicado.",
  options: [
    { name: "canal", description: "Canal a consultar (por defecto el actual)", type: 7, required: false },
  ],
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const channel = ctx.getChannelOption("canal", false) || ctx.channel;
    if (!channel) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Canal no encontrado."));
    return ctx.reply(
      visuals.info(ctx, `Canal: #${channel.name}`, channel.topic ? visuals.truncate(channel.topic, 300) : "Sin topic.", {
        banner: false,
        fields: [
          { name: "ID", value: visuals.inlineCode(channel.id), inline: true },
          { name: "Tipo", value: TYPE_NAMES[channel.type] || String(channel.type), inline: true },
          { name: "Categoria", value: channel.parent ? channel.parent.name : visuals.LABELS.none, inline: true },
          { name: "Posicion", value: visuals.inlineCode(channel.position ?? 0), inline: true },
          { name: "Slowmode", value: `${channel.rateLimitPerUser || 0}s`, inline: true },
          { name: "NSFW", value: channel.nsfw ? visuals.LABELS.yes : visuals.LABELS.no, inline: true },
          { name: "Creado", value: visuals.formatDate(channel.createdAt), inline: true },
          { name: "Overwrites", value: visuals.inlineCode(channel.permissionOverwrites ? channel.permissionOverwrites.cache.size : 0), inline: true },
        ],
      })
    );
  },
};
