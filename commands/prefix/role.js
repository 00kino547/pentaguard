const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "role",
  description: "Agrega o quita un rol: role add/remove @usuario @rol",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const action = String((ctx.args && ctx.args[0]) || "").toLowerCase();
    if (!["add", "remove"].includes(action)) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `role add|remove @usuario @rol`"));

    const member = pickMember(ctx.message, (ctx.args || []).slice(1));
    let role = ctx.message.mentions.roles.size > 1 ? ctx.message.mentions.roles.last() : ctx.message.mentions.roles.first();
    if (!role) {
      const raw = ((ctx.args || []).slice(2).join(" ") || "").trim();
      if (raw) {
        const id = raw.replace(/[<@&>]/g, "");
        role = ctx.guild.roles.cache.get(id) || ctx.guild.roles.cache.find((r) => r.name.toLowerCase() === raw.toLowerCase());
      }
    }
    if (!member || !role) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `role add|remove @usuario @rol`"));
    if (!role.editable) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No puedo gestionar ese rol (jerarquia/permisos)."));
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ManageRoles" });
    if (guard) return ctx.reply(guard);
    const reason = `Rol ${action} por ${ctx.user.tag}`;
    const failure = await runAction(ctx, {
      label: `prefix:role:${action}`,
      run: () => (action === "add" ? member.roles.add(role, reason) : member.roles.remove(role, reason)).then(() => true),
    });
    if (failure) return ctx.reply(failure);
    return ctx.reply(finishAction(ctx, {
      type: `role_${action}`,
      target: member,
      reason,
      kind: action === "add" ? "success" : "warning",
      title: action === "add" ? "Rol agregado" : "Rol removido",
      extra: [{ name: "Rol", value: role.toString(), inline: true }],
    }));
  },
};
