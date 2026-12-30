const visuals = require("../../src/utils/visuals");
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
    return ctx.reply(
      visuals.info(ctx, visuals.TITLES.userInfo, `${user.tag} ? ${visuals.inlineCode(user.id)}`, {
        banner: false,
        thumbnail: visuals.memberAvatar(user),
        fields: [
          { name: "Usuario", value: visuals.userTag(user), inline: false },
          { name: "Bot", value: user.bot ? visuals.LABELS.yes : visuals.LABELS.no, inline: true },
          { name: "Cuenta creada", value: visuals.formatDate(user.createdAt), inline: true },
          { name: "Entro al servidor", value: visuals.formatDate(member.joinedAt), inline: true },
          { name: `Roles (${Math.max(0, member.roles.cache.size - 1)})`, value: roles.length ? roles.join(", ") : "Sin roles", inline: false },
        ],
      })
    );
  },
};
