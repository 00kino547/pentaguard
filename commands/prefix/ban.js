const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "ban",
  description: "Banea a un miembro.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  botPerms: ["BAN_MEMBERS"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `ban @usuario [razon]`"));
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Ban por ${ctx.user.tag}`;
    const guard = checkAction(ctx, member, { action: "banear", botPerm: "BanMembers" });
    if (guard) return ctx.reply(guard);
    const failure = await runAction(ctx, { label: "prefix:ban", run: () => member.ban({ reason }).then(() => true) });
    if (failure) return ctx.reply(failure);
    return ctx.reply(finishAction(ctx, {
      type: "ban",
      target: member,
      reason,
      kind: "danger",
      title: "Miembro baneado",
      dm: { title: "Has sido baneado", description: `Fuiste baneado de **${ctx.guild.name}**.` },
    }));
  },
};
