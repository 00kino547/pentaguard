const { buildInvitesEmbed, buildLeaderboardEmbed } = require("../../src/utils/inviteTracker");
const visuals = require("../../src/utils/visuals");

function brand(embed) {
  return embed
    .setAuthor({ name: visuals.BRAND.name, iconURL: visuals.safeUrl(visuals.BRAND.iconUrl) || undefined })
    .setImage(visuals.safeUrl(visuals.BRAND.bannerUrl) || undefined);
}

module.exports = {
  name: "invites",
  description: "Muestra las invitaciones de un usuario o el ranking del servidor.",
  guildOnly: true,
  options: [
    { name: "usuario", description: "Usuario a consultar (por defecto tú)", type: 6, required: false },
    { name: "top", description: "Mostrar el ranking de invitadores", type: 5, required: false },
  ],
  async execute(ctx) {
    const guild = ctx.guild;
    const cfg = ctx.store.getInviteTracker(guild.id);
    if (ctx.getBoolean("top", false)) {
      const rows = ctx.store.getInviteLeaderboard(guild.id, 10);
      return ctx.reply(visuals.payload(brand(buildLeaderboardEmbed(guild, rows))));
    }
    const user = ctx.getUserOption("usuario", false) || ctx.user;
    const stats = ctx.store.getInviteStats(guild.id, user.id);
    const invitedBy = ctx.store.getInvitedBy(guild.id, user.id);
    return ctx.reply(visuals.payload(brand(buildInvitesEmbed({ user, stats, invitedBy, enabled: Boolean(cfg.enabled) }))));
  },
};
