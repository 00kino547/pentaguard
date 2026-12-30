const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "kick",
  description: "Expulsa a un miembro.",
  guildOnly: true,
  userPerms: ["KICK_MEMBERS"],
  botPerms: ["KICK_MEMBERS"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["KICK_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `kick @usuario [razon]`"));
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Kick por ${ctx.user.tag}`;
    const guard = checkAction(ctx, member, { action: "expulsar", botPerm: "KickMembers" });
    if (guard) return ctx.reply(guard);
    const failure = await runAction(ctx, { label: "prefix:kick", run: () => member.kick(reason).then(() => true) });
    if (failure) return ctx.reply(failure);
    return ctx.reply(finishAction(ctx, {
      type: "kick",
      target: member,
      reason,
      kind: "warning",
      title: "Miembro expulsado",
      dm: { title: "Has sido expulsado", description: `Fuiste expulsado de **${ctx.guild.name}**.` },
    }));
  },
};
