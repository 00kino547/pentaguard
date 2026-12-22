const { EmbedBuilder, ChannelType } = require("discord.js");

module.exports = {
  name: "serverinfo",
  aliases: ["server", "guildinfo"],
  description: "Muestra informacion del servidor.",
  guildOnly: true,
  async execute(ctx) {
    const g = ctx.guild;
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
        { name: "Canales", value: `Texto: ${text} | Voz: ${voice} | Cat: ${categories}`, inline: false },
        { name: "Creado", value: g.createdAt ? g.createdAt.toISOString().slice(0, 10) : "N/A", inline: true }
      )
      .setTimestamp(new Date());
    return ctx.reply({ embeds: [embed] });
  },
};
