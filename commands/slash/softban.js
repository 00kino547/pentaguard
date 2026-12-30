const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "softban",
  description: "Banea, borra mensajes recientes y desbanea a un miembro.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  options: [
    { name: "usuario", description: "Miembro", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Softban por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member || user, {
      action: "banear",
      botPerm: "BanMembers",
    });
    if (guard) return ctx.reply(guard);

    const failure = await runAction(ctx, {
      label: "slash:softban:ban",
      run: async () => {
        await ctx.guild.members.ban(user.id, { reason, deleteMessageSeconds: 7 * 86_400 });
        await ctx.guild.members.unban(user.id, `softban completado: ${reason}`);
        return true;
      },
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: "softban",
      target: member || user,
      reason,
      kind: "danger",
      title: "Softban aplicado",
      description: "Se borraron los ultimos 7 dias de mensajes y el usuario fue desbaneado.",
      dm: { title: "Has sido expulsado (softban)", description: `Tus mensajes recientes en **${ctx.guild.name}** fueron eliminados.` },
    }));
  },
};
