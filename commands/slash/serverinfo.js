const { EmbedBuilder, ChannelType, MessageFlags } = require("discord.js");

module.exports = {
  name: "serverinfo",
  description: "Muestra informacion del servidor.",
  async execute(ctx) {
    const g = ctx.guild;
    if (!g) return ctx.reply({ content: "Este comando solo funciona en servidores.", flags: MessageFlags.Ephemeral });
    const channels = g.channels.cache;
    const text = channels.filter((c) => c.type === ChannelType.GuildText).size;
    const voice = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
    const categories = channels.filter((c) => c.type === ChannelType.GuildCategory).size;
    const owner = g.ownerId ? `<@${g.ownerId}> (${g.ownerId})` : "Desconocido";
    const embed = new EmbedBuilder()
      .setTitle("Server Info")
      .setColor(0x9b59b6)
      .setThumbnail(g.iconURL({ size: 256 }))
      .addFields(
        { name: "Nombre", value: g.name, inline: true },
        { name: "ID", value: g.id, inline: true },
        { name: "Owner", value: owner, inline: true },
        { name: "Miembros", value: String(g.memberCount), inline: true },
        { name: "Roles", value: String(g.roles.cache.size), inline: true },
        { name: "Canales", value: `Texto: ${text} | Voz: ${voice} | Cat: ${categories}`, inline: false }
      )
      .setTimestamp(new Date());
    return ctx.reply({ embeds: [embed] });
  },
};
