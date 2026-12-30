const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

const MAX_UNBANS = 100;

module.exports = {
  name: "unbanall",
  description: "Desbanea hasta 100 usuarios con confirmacion y dry-run.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  options: [
    { name: "dry_run", description: "Simular sin desbanear", type: 5, required: false },
    { name: "confirmar", description: "Escribe CONFIRMAR para ejecutar", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const dryRun = Boolean(ctx.getBoolean("dry_run", false));
    const confirm = String(ctx.getString("confirmar", false) || "").trim().toUpperCase();
    if (!dryRun && confirm !== "CONFIRMAR") {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Usa `dry_run:true` para previsualizar o escribe `CONFIRMAR` en `confirmar`."));
    }

    await ctx.defer({ flags: 64 }).catch(() => null);
    const bans = await safeRun(() => ctx.guild.bans.fetch({ limit: MAX_UNBANS }), {
      logger: ctx.logger,
      label: "slash:unbanall:fetch",
      timeoutMs: 10_000,
    });
    if (!bans) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude leer la lista de baneos."));
    const targets = Array.from(bans.values()).slice(0, MAX_UNBANS);

    if (dryRun) {
      return ctx.reply(
        visuals.info(ctx, visuals.TITLES.dryRun, `Se desbanearian **${targets.length}** usuarios (maximo ${MAX_UNBANS}). No se cambio nada.`, {
          ephemeral: true,
          banner: false,
        })
      );
    }

    let done = 0;
    let failed = 0;
    for (const ban of targets) {
      const id = ban.user ? ban.user.id : ban.user_id;
      const ok = await safeRun(() => ctx.guild.members.unban(id, `unbanall por ${ctx.user.tag}`).then(() => true), {
        logger: { ...ctx.logger, warn() {} },
        label: `slash:unbanall:${id}`,
        timeoutMs: 5000,
      });
      if (ok) done += 1;
      else failed += 1;
    }

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "unbanall",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Desbaneo masivo: ${done} usuarios`,
      extra: { done, failed },
    });

    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Desbaneo masivo completado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [
        { name: "Desbaneados", value: visuals.inlineCode(done), inline: true },
        { name: "Fallidos", value: visuals.inlineCode(failed), inline: true },
      ],
    }));
  },
};
