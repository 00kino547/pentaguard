const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "deleterole",
  description: "Elimina un rol gestionable inferior al bot.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  options: [
    { name: "rol", description: "Rol a eliminar", type: 8, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const role = ctx.getRoleOption("rol", true);
    if (!role || !role.editable || role.id === ctx.guild.id) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "No puedo gestionar ese rol."));
    }
    const me = ctx.guild.members.me;
    if (me && me.roles.highest && role.position >= me.roles.highest.position) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "El rol tiene jerarquia igual o superior a la del bot."));
    }
    const reason = String(ctx.getString("razon") || `Eliminado por ${ctx.user.tag}`).slice(0, 1000);
    const deleted = await safeRun(() => role.delete(reason).then(() => true), {
      logger: ctx.logger,
      label: "slash:deleterole",
      timeoutMs: 10_000,
    });
    if (!deleted) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude eliminar el rol."));

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "deleterole",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      extra: { roleId: role.id, roleName: role.name },
    });
    return ctx.reply(visuals.action(ctx, {
      kind: "danger",
      title: "Rol eliminado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [{ name: "Rol", value: visuals.truncate(role.name, 100), inline: true }],
    }));
  },
};
