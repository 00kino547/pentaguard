const visuals = require("../../src/utils/visuals");
const { buildInvitesEmbed, buildLeaderboardEmbed } = require("../../src/utils/inviteTracker");
const { getUser } = require("../../src/utils/apiSafe");

function extractUserId(raw) {
  if (!raw) return null;
  const str = String(raw).trim();
  const mention = str.match(/^<@!?(\d{17,20})>$/);
  if (mention) return mention[1];
  if (/^\d{17,20}$/.test(str)) return str;
  return null;
}

function brand(embed) {
  return embed
    .setAuthor({ name: visuals.BRAND.name, iconURL: visuals.safeUrl(visuals.BRAND.iconUrl) || undefined })
    .setImage(visuals.safeUrl(visuals.BRAND.bannerUrl) || undefined);
}

module.exports = {
  name: "invites",
  aliases: ["inv"],
  description: "Muestra las invitaciones de un usuario, o el ranking con 'top'.",
  guildOnly: true,
  async execute(ctx) {
    const guild = ctx.guild;
    const cfg = ctx.store.getInviteTracker(guild.id);
    const firstArg = ctx.args && ctx.args[0] ? String(ctx.args[0]).toLowerCase() : "";

    if (firstArg === "top" || firstArg === "lb" || firstArg === "ranking") {
      const rows = ctx.store.getInviteLeaderboard(guild.id, 10);
      return ctx.reply(visuals.payload(brand(buildLeaderboardEmbed(guild, rows))));
    }

    let user = null;
    if (ctx.message && ctx.message.mentions && ctx.message.mentions.users) {
      user = ctx.message.mentions.users.first() || null;
    }
    if (!user && firstArg) {
      const userId = extractUserId(firstArg);
      if (userId) {
        user = ctx.client.users.cache.get(userId) || (await getUser(ctx.client, userId, { logger: ctx.logger }));
      } else {
        return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Menciona a un usuario válido, pasa su ID, usa `top` o no pongas nada para ver las tuyas."));
      }
    }
    if (!user) user = ctx.user;

    const stats = ctx.store.getInviteStats(guild.id, user.id);
    const invitedBy = ctx.store.getInvitedBy(guild.id, user.id);
    return ctx.reply(visuals.payload(brand(buildInvitesEmbed({ user, stats, invitedBy, enabled: Boolean(cfg.enabled) }))));
  },
};
