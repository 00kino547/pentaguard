const visuals = require("../../src/utils/visuals");
const { safeRun } = require("../../src/utils/apiSafe");
const { requireGuild, requirePerms, resolveTarget, checkAction } = require("../../src/utils/safeCommand");
const { parseDuration } = require("../../src/utils/duration");

module.exports = {
  name: "temprole",
  description: "Da un rol temporal a un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: true },
    { name: "rol", description: "Rol", type: 8, required: true },
    { name: "duracion", description: "Duracion (5m, 2h, 1d, max 7d)", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const parsed = parseDuration(ctx.getString("duracion", true), { minMs: 60_000, maxMs: 7 * 86_400_000 });
    if (!parsed.ok) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, parsed.error));

    const user = ctx.getUserOption("usuario", true);
    const role = ctx.getRoleOption("rol", true);
    const reason = String(ctx.getString("razon") || `Rol temporal por ${ctx.user.tag}`).slice(0, 1000);
    if (!role || !role.editable) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Rol no encontrado o no editable."));
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ManageRoles" });
    if (guard) return ctx.reply(guard);

    const added = await safeRun(() => member.roles.add(role, reason), {
      logger: ctx.logger,
      label: "slash:temprole",
    });
    if (added === null) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude asignar el rol."));

    const until = Date.now() + parsed.ms;
    ctx.store.addTempRole(ctx.guild.id, {
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: user.id,
      roleId: role.id,
      by: ctx.user.id,
      until,
      done: false,
      ts: Date.now(),
    });
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "temprole",
      userId: user.id,
      userTag: user.tag,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      durationMs: parsed.ms,
      expiresAt: until,
      extra: { roleId: role.id, roleName: role.name },
    });
    ctx.store.addAudit(ctx.guild.id, {
      type: "temprole",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      targetId: user.id,
      roleId: role.id,
      until,
    });

    return ctx.reply(visuals.action(ctx, {
      kind: "info",
      title: "Rol temporal asignado",
      target: visuals.userTag(user),
      moderator: visuals.userTag(ctx.user),
      reason,
      caseId: record.id,
      thumbnail: visuals.memberAvatar(member),
      extra: [
        { name: "Rol", value: role.toString(), inline: true },
        { name: "Duracion", value: parsed.text, inline: true },
        { name: "Expira", value: visuals.formatDate(until), inline: true },
      ],
    }));
  },
};
