const { EmbedBuilder } = require("discord.js");
const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "userinfo",
  aliases: ["user", "whois"],
  description: "Muestra informacion de un usuario.",
  guildOnly: true,
  async execute(ctx) {
    const member = (ctx.args && ctx.args.length ? pickMember(ctx.message, ctx.args) : ctx.member) || ctx.member;
    const user = member.user;
    const roles = member.roles.cache
      .filter((r) => r.id !== ctx.guild.id)
      .map((r) => r.toString())
      .slice(0, 10);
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
