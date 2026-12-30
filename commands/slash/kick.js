const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "kick",
  description: "Expulsa a un miembro.",
  guildOnly: true,
  userPerms: ["KICK_MEMBERS"],
  options: [
    { name: "usuario", description: "Miembro a expulsar", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["KICK_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Kick por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member, { action: "expulsar", botPerm: "KickMembers" });
    if (guard) return ctx.reply(guard);

    const failure = await runAction(ctx, {
      label: "slash:kick",
      run: () => member.kick(reason).then(() => true),
    });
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
