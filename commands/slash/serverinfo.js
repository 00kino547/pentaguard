const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "serverinfo",
  description: "Muestra informacion del servidor.",
  async execute(ctx) {
    const g = ctx.guild;
    if (!g) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Este comando solo funciona en servidores."));
    const channels = g.channels.cache;
    const text = channels.filter((c) => c.type === ChannelType.GuildText).size;
    const voice = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
    const categories = channels.filter((c) => c.type === ChannelType.GuildCategory).size;
    const owner = g.ownerId ? `<@${g.ownerId}> (${visuals.inlineCode(g.ownerId)})` : visuals.LABELS.unknown;
    return ctx.reply(
      visuals.info(ctx, visuals.TITLES.serverInfo, g.description ? visuals.truncate(g.description, 300) : undefined, {
        banner: true,
        thumbnail: g.iconURL({ size: 256 }),
        fields: [
          { name: "Nombre", value: visuals.truncate(g.name, 256), inline: true },
          { name: "ID", value: visuals.inlineCode(g.id), inline: true },
          { name: "Owner", value: owner, inline: true },
          { name: "Miembros", value: visuals.inlineCode(g.memberCount), inline: true },
          { name: "Roles", value: visuals.inlineCode(g.roles.cache.size), inline: true },
          { name: "Canales", value: `Texto: ${text} · Voz: ${voice} · Categorias: ${categories}`, inline: false },
          { name: "Creado", value: visuals.formatDate(g.createdAt), inline: true },
          { name: "Nivel de verificacion", value: String(g.verificationLevel ?? visuals.LABELS.unknown), inline: true },
          { name: "Boosts", value: visuals.inlineCode(g.premiumSubscriptionCount || 0), inline: true },
        ],
      })
    );
  },
};
