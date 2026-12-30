const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "clearwarnings",
  aliases: ["clearwarns", "delwarns"],
  description: "Limpia advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `clearwarnings @usuario`"));
    const removed = ctx.store.clearWarnings(ctx.guild.id, member.id);
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "clearwarnings",
      userId: member.id,
      userTag: member.user.tag,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Se eliminaron ${removed} advertencias`,
      extra: { removed },
    });
    ctx.store.addModlog(ctx.guild.id, { type: "clearwarnings", caseId: record.id, ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: member.id, removed });
    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Advertencias eliminadas",
      target: visuals.userTag(member.user),
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      thumbnail: visuals.memberAvatar(member.user),
      extra: [{ name: "Eliminadas", value: visuals.inlineCode(removed), inline: true }],
    }));
  },
};
