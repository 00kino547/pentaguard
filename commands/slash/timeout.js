const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, resolveTarget, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");
const { parseDuration } = require("../../src/utils/duration");

module.exports = {
  name: "timeout",
  description: "Silencia a un miembro (1m - 28d).",
  aliases: ["mute"],
  guildOnly: true,
  userPerms: ["MODERATE_MEMBERS"],
  options: [
    { name: "usuario", description: "Miembro a silenciar", type: 6, required: true },
    { name: "duracion", description: "Duracion (1m, 2h, 1d, max 28d)", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MODERATE_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const parsed = parseDuration(ctx.getString("duracion", true), { minMs: 60_000, maxMs: 28 * 86_400_000 });
    if (!parsed.ok) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, parsed.error));
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Timeout por ${ctx.user.tag}`).slice(0, 1000);
    const member = await resolveTarget(ctx, user);
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ModerateMembers" });
    if (guard) return ctx.reply(guard);

    const until = Date.now() + parsed.ms;
    const failure = await runAction(ctx, {
      label: "slash:timeout",
      run: () => member.timeout(until, reason).then(() => true),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(finishAction(ctx, {
      type: "timeout",
      target: member,
      reason,
      durationMs: parsed.ms,
      expiresAt: until,
      kind: "warning",
      title: "Miembro silenciado",
      dm: { title: "Has sido silenciado", description: `Tu acceso a **${ctx.guild.name}** ha sido restringido.`, showDuration: true },
      extra: [{ name: "Expira", value: visuals.formatDate(until), inline: true }],
    }));
  },
};
