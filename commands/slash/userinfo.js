const visuals = require("../../src/utils/visuals");
const { getMember } = require("../../src/utils/apiSafe");

module.exports = {
  name: "userinfo",
  description: "Muestra informacion de un usuario.",
  options: [
    { name: "usuario", description: "Usuario a consultar", type: 6, required: false },
  ],
  async execute(ctx) {
    const guild = ctx.guild;
    if (!guild) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Este comando solo funciona en servidores."));
    const target = ctx.getUserOption("usuario") || ctx.user;
    const member = await getMember(guild, target.id, { logger: ctx.logger });
    if (!member) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No encontre ese usuario en el servidor."));
    const user = member.user || target;
    const roles = member.roles.cache
      .filter((r) => r.id !== guild.id)
      .map((r) => r.toString())
      .slice(0, 10);
    return ctx.reply(
      visuals.info(ctx, visuals.TITLES.userInfo, `${user.tag} · ${visuals.inlineCode(user.id)}`, {
        banner: false,
        thumbnail: visuals.memberAvatar(user),
        fields: [
          { name: "Usuario", value: visuals.userTag(user), inline: false },
          { name: "Bot", value: user.bot ? visuals.LABELS.yes : visuals.LABELS.no, inline: true },
          { name: "Cuenta creada", value: visuals.formatDate(user.createdAt), inline: true },
          { name: "Entro al servidor", value: visuals.formatDate(member.joinedAt), inline: true },
          { name: "Estado", value: member.presence ? String(member.presence.status) : "offline", inline: true },
          { name: `Roles (${Math.max(0, member.roles.cache.size - 1)})`, value: roles.length ? roles.join(", ") : "Sin roles", inline: false },
        ],
      })
    );
  },
};
