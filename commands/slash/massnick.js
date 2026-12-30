const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { getMembers } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const modCases = require("../../src/utils/modCases");

const MAX_MEMBERS = 200;
const BURST = 10;
const WINDOW_MS = 1000;

module.exports = {
  name: "massnick",
  description: "Cambia el apodo de forma masiva (filtrado y acotado).",
  guildOnly: true,
  userPerms: ["MANAGE_NICKNAMES"],
  options: [
    { name: "apodo", description: "Nuevo apodo o 'clear'", type: 3, required: true },
    { name: "rol", description: "Solo miembros con este rol", type: 8, required: false },
    { name: "solo_bots", description: "Solo bots", type: 5, required: false },
    { name: "solo_humanos", description: "Solo humanos", type: 5, required: false },
    { name: "limite", description: "Maximo de miembros (1-200)", type: 4, required: false, min_value: 1, max_value: MAX_MEMBERS },
    { name: "dry_run", description: "Simular sin cambiar apodos", type: 5, required: false },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_NICKNAMES"]);
    if (denied) return ctx.reply(denied);

    const nick = String(ctx.getString("apodo", true) || "").trim();
    const value = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);
    const role = ctx.getRoleOption("rol", false);
    const onlyBots = Boolean(ctx.getBoolean("solo_bots", false));
    const onlyHumans = Boolean(ctx.getBoolean("solo_humanos", false));
    const limit = Math.max(1, Math.min(MAX_MEMBERS, Number(ctx.getInteger("limite", false)) || MAX_MEMBERS));
    const dryRun = Boolean(ctx.getBoolean("dry_run", false));
    const reason = String(ctx.getString("razon") || `Massnick por ${ctx.user.tag}`).slice(0, 1000);

    if (onlyBots && onlyHumans) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "No puedes usar solo_bots y solo_humanos a la vez."));
    }

    await ctx.defer({ flags: 64 }).catch(() => null);
    const members = (await getMembers(ctx.guild, { logger: ctx.logger, force: true })).filter((member) => {
      if (!member || !member.manageable) return false;
      if (!modCases.checkTarget(ctx, member, { action: "moderar" }).ok) return false;
      if (role && !(member.roles && member.roles.cache && member.roles.cache.has(role.id))) return false;
      if (onlyBots && !(member.user && member.user.bot)) return false;
      if (onlyHumans && member.user && member.user.bot) return false;
      const current = member.nickname || null;
      if (current === value) return false;
      return true;
    }).slice(0, limit);

    if (dryRun) {
      return ctx.reply(visuals.info(ctx, visuals.TITLES.dryRun, `Se cambiaria el apodo de **${members.length}** miembros. No se cambio nada.`, {
        ephemeral: true,
        banner: false,
        fields: [
          { name: "Apodo", value: value ? visuals.truncate(value, 100) : "_Limpiado_", inline: true },
          { name: "Rol", value: role ? role.toString() : visuals.LABELS.none, inline: true },
          { name: "Limite", value: visuals.inlineCode(limit), inline: true },
        ],
      }));
    }

    if (members.length === 0) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No hay miembros que coincidan con los filtros."));
    }

    const tasks = roundRobinTasks(members, 1, () => ctx.guild.id);
    const result = await runBucketBounded(tasks, ({ item }) => item.setNickname(value, reason), {
      logger: ctx.logger,
      label: "slash:massnick",
      burst: BURST,
      windowMs: WINDOW_MS,
      gapMs: 10,
      concurrency: 10,
    });

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "massnick",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      extra: { ok: result.ok, failed: result.failed, roleId: role ? role.id : null, value },
    });
    ctx.store.addModlog(ctx.guild.id, {
      type: "massnick",
      caseId: record.id,
      ts: record.ts,
      moderatorId: ctx.user.id,
      ok: result.ok,
      failed: result.failed,
    });

    return ctx.reply(visuals.action(ctx, {
      kind: "warning",
      title: "Massnick completado",
      moderator: visuals.userTag(ctx.user),
      reason,
      caseId: record.id,
      extra: [
        { name: "Apodo", value: value ? visuals.truncate(value, 100) : "_Limpiado_", inline: true },
        { name: "Cambiados", value: visuals.inlineCode(result.ok), inline: true },
        { name: "Fallidos", value: visuals.inlineCode(result.failed), inline: true },
        { name: "Rol filtro", value: role ? role.toString() : visuals.LABELS.none, inline: true },
      ],
    }));
  },
};
