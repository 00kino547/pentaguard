const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "nick",
  description: "Cambia el apodo de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_NICKNAMES"],
  options: [
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "apodo", description: "Nuevo apodo (usa 'clear' para limpiar)", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_NICKNAMES"]);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", true);
    const nick = String(ctx.getString("apodo", true) || "").trim();
    const reason = String(ctx.getString("razon") || `Cambio de apodo por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ManageNicknames" });
    if (guard) return ctx.reply(guard);
    const nextNick = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);

    const failure = await runAction(ctx, {
      label: "slash:nick",
      run: () => member.setNickname(nextNick, reason).then(() => true),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: "nick",
      target: member,
      reason,
      title: "Apodo actualizado",
      kind: "info",
      extra: [{ name: "Nuevo apodo", value: nextNick ? visuals.truncate(nextNick, 100) : "_Limpiado_", inline: true }],
    }));
  },
};
