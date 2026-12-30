const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "untimeout",
  description: "Quita el silencio a un miembro.",
  aliases: ["unmute"],
  guildOnly: true,
  userPerms: ["MODERATE_MEMBERS"],
  options: [
    { name: "usuario", description: "Miembro", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MODERATE_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Untimeout por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ModerateMembers" });
    if (guard) return ctx.reply(guard);

    const failure = await runAction(ctx, {
      label: "slash:untimeout",
      run: () => member.timeout(null, reason).then(() => true),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: "untimeout",
      target: member,
      reason,
      kind: "success",
      title: "Silencio removido",
      dm: { title: "Silencio removido", description: `Ya puedes participar de nuevo en **${ctx.guild.name}**.` },
    }));
  },
};
