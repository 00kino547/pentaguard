const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");
const modCases = require("../../src/utils/modCases");

const MAX_MEMBERS = 50;

module.exports = {
  name: "roleadd",
  description: "Agrega un rol hasta 50 miembros con dry-run.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  options: [
    { name: "rol", description: "Rol a asignar", type: 8, required: true },
    { name: "cantidad", description: "Maximo de miembros (1-50)", type: 4, required: false, min_value: 1, max_value: MAX_MEMBERS },
    { name: "dry_run", description: "Simular sin asignar", type: 5, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const role = ctx.getRoleOption("rol", true);
    if (!role || !role.editable) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Rol no encontrado o no gestionable."));
    const max = Math.max(1, Math.min(MAX_MEMBERS, Number(ctx.getInteger("cantidad", false)) || MAX_MEMBERS));
    const members = Array.from(ctx.guild.members.cache.values())
      .filter((m) => !m.user.bot && !m.roles.cache.has(role.id) && modCases.checkTarget(ctx, m, { action: "moderar" }).ok)
      .slice(0, max);

    if (Boolean(ctx.getBoolean("dry_run", false))) {
      return ctx.reply(visuals.info(ctx, visuals.TITLES.dryRun, `Se asignaria **${role.name}** a ${members.length} miembros.`, {
        ephemeral: true,
        banner: false,
      }));
    }

    await ctx.defer({ flags: 64 }).catch(() => null);

    let ok = 0;
    let failed = 0;
    for (const member of members) {
      const result = await safeRun(() => member.roles.add(role, `roleadd por ${ctx.user.tag}`), {
        logger: { ...ctx.logger, warn() {} },
        label: `slash:roleadd:${member.id}`,
        timeoutMs: 5000,
      });
      if (result === null) failed += 1;
      else ok += 1;
    }
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "roleadd",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Rol ${role.name} asignado a ${ok} miembros`,
      extra: { roleId: role.id, ok, failed },
    });
    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Rol asignado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [
        { name: "Rol", value: role.toString(), inline: true },
        { name: "Asignados", value: visuals.inlineCode(ok), inline: true },
        { name: "Fallidos", value: visuals.inlineCode(failed), inline: true },
      ],
    }));
  },
};
