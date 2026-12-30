const { EmbedBuilder, MessageFlags } = require("discord.js");
const { getMember } = require("../../src/utils/apiSafe");

module.exports = {
  name: "userinfo",
  description: "Muestra informacion de un usuario.",
  options: [
    { name: "usuario", description: "Usuario a consultar", type: 6, required: false },
  ],
  async execute(ctx) {
    const guild = ctx.guild;
    if (!guild) return ctx.reply({ content: "Este comando solo funciona en servidores.", flags: MessageFlags.Ephemeral });
    const target = ctx.getUserOption("usuario") || ctx.user;
    const member = await getMember(guild, target.id, { logger: ctx.logger });
    if (!member) return ctx.reply({ content: "No encontre ese usuario en el servidor.", flags: MessageFlags.Ephemeral });
    const user = member.user;
    const roles = member.roles.cache.filter((r) => r.id !== guild.id).map((r) => r.toString()).slice(0, 10);
    const embed = new EmbedBuilder()
      .setTitle("User Info")
      .setColor(0x1abc9c)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "Usuario", value: `${user.tag} (${user.id})`, inline: false },
        { name: "Bot", value: user.bot ? "Si" : "No", inline: true },
        { name: "Cuenta creada", value: user.createdAt ? user.createdAt.toISOString().slice(0, 10) : "N/A", inline: true },
        { name: "Entro al server", value: member.joinedAt ? member.joinedAt.toISOString().slice(0, 10) : "N/A", inline: true },
        { name: `Roles (${Math.max(0, member.roles.cache.size - 1)})`, value: roles.length ? roles.join(", ") : "Sin roles", inline: false }
      );
    return ctx.reply({ embeds: [embed] });
  },
};
