const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "role",
  description: "Agrega o quita un rol a un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  options: [
    { name: "accion", description: "add o remove", type: 3, required: true, choices: [{ name: "add", value: "add" }, { name: "remove", value: "remove" }] },
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "rol", description: "Rol", type: 8, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const action = String(ctx.getString("accion", true));
    const user = ctx.getUserOption("usuario", true);
    const role = ctx.getRoleOption("rol", true);
    const reason = String(ctx.getString("razon") || `Rol ${action} por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    if (!role || !role.editable) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No encontre el rol o no puedo gestionarlo."));
    }
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ManageRoles" });
    if (guard) return ctx.reply(guard);

    const failure = await runAction(ctx, {
      label: "slash:role",
      run: () => (action === "add" ? member.roles.add(role, reason) : member.roles.remove(role, reason)).then(() => true),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: `role_${action}`,
      target: member,
      reason,
      title: action === "add" ? "Rol agregado" : "Rol removido",
      kind: action === "add" ? "success" : "warning",
      extra: [{ name: "Rol", value: role.toString(), inline: true }],
    }));
  },
};
