const { PermissionFlagsBits, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const { getMember, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "temprole",
  description: "Da un rol temporal a un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: true },
    { name: "rol", description: "Rol", type: 8, required: true },
    { name: "minutos", description: "Duracion en minutos", type: 4, required: true },
  ],
  async execute(ctx) {
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return ctx.reply({ content: t("needPerms", ["MANAGE_ROLES"]), flags: MessageFlags.Ephemeral });
    }

    const user = ctx.getUserOption("usuario", true);
    const role = ctx.getRoleOption("rol", true);
    const minutos = Number(ctx.getInteger("minutos", true));

    if (!user || !role || !role.editable) {
      return ctx.reply({ content: t("notFound"), flags: MessageFlags.Ephemeral });
    }
    if (!Number.isFinite(minutos) || minutos < 1 || minutos > 10080) {
      return ctx.reply({ content: t("invalidAmount"), flags: MessageFlags.Ephemeral });
    }

    const member = await getMember(ctx.guild, user.id, { logger: ctx.logger });
    if (!member) return ctx.reply({ content: t("notFound"), flags: MessageFlags.Ephemeral });

    await safeRun(() => member.roles.add(role, `temprole por ${ctx.user.tag}`), {
      logger: ctx.logger,
      label: "slash:temprole",
    });

    const until = Date.now() + Math.floor(minutos * 60_000);
    ctx.store.addTempRole(ctx.guild.id, {
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: user.id,
      roleId: role.id,
      by: ctx.user.id,
      until,
      done: false,
      ts: Date.now(),
    });

    ctx.store.addAudit(ctx.guild.id, {
      type: "temprole",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      targetId: user.id,
      roleId: role.id,
      until,
    });

    return ctx.reply({ content: t("tempRoleSet", new Date(until).toISOString()), flags: MessageFlags.Ephemeral });
  },
};
