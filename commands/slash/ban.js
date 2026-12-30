const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "ban",
  description: "Banea a un miembro.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  options: [
    { name: "usuario", description: "Miembro a banear", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Ban por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member || user, {
      action: "banear",
      botPerm: "BanMembers",
    });
    if (guard) return ctx.reply(guard);

    const failure = await runAction(ctx, {
      label: "slash:ban",
      run: () => (member ? member.ban({ reason }) : ctx.guild.members.ban(user.id, { reason })).then(() => true),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: "ban",
      target: member || user,
      reason,
      kind: "danger",
      title: "Miembro baneado",
      dm: { title: "Has sido baneado", description: `Fuiste baneado de **${ctx.guild.name}**.` },
    }));
  },
};
