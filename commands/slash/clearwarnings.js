const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "clearwarnings",
  description: "Limpia advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const removed = ctx.store.clearWarnings(ctx.guild.id, user.id);
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "clearwarnings",
      userId: user.id,
      userTag: user.tag,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Se eliminaron ${removed} advertencias`,
      extra: { removed },
    });
    ctx.store.addModlog(ctx.guild.id, {
      type: "clearwarnings",
      caseId: record.id,
      ts: Date.now(),
      guildId: ctx.guild.id,
      moderatorId: ctx.user.id,
      targetId: user.id,
      removed,
    });
    return ctx.reply(
      visuals.action(ctx, {
        kind: "success",
        title: "Advertencias eliminadas",
        target: visuals.userTag(user),
        moderator: visuals.userTag(ctx.user),
        caseId: record.id,
        thumbnail: visuals.memberAvatar(user),
        extra: [{ name: "Eliminadas", value: visuals.inlineCode(removed), inline: true }],
      })
    );
  },
};
