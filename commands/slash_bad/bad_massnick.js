const { defer, progress, finish } = require("./_shared");
const { getMembers } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const { raid: strings } = require("../../src/utils/strings");

const GUILD_MEMBER_BURST = 10;
const GUILD_MEMBER_WINDOW_MS = 1000;

module.exports = {
  name: "bad_massnick",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  options: [
    { name: "apodo", description: "Apodo nuevo o 'clear'", type: 3, required: true },
  ],
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    const nick = String(ctx.getString("apodo", true)).trim();
    const value = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);

    ctx.logger.warn("slash bad:massnick ejecutado", { guild: ctx.guild.id, by: ctx.user.id, nick: value });
    await progress(ctx, "Cambio masivo de apodos", "Obteniendo miembros y aplicando apodos.", [
      { name: "Apodo", value: value || "_Limpiar apodos_", inline: true },
    ]);

    const members = (await getMembers(ctx.guild, { logger: ctx.logger, force: true })).filter(
      (member) => member && member.manageable
    );
    if (members.length === 0) {
      return finish(ctx, "No se obtuvieron miembros gestionables para cambiar el apodo.", { kind: "danger" });
    }

    const tasks = roundRobinTasks(members, 1, () => ctx.guild.id);
    const result = await runBucketBounded(
      tasks,
      ({ item }) => item.setNickname(value, strings.reasons.massnick),
      {
        logger: ctx.logger,
        label: "slash_bad_massnick",
        burst: GUILD_MEMBER_BURST,
        windowMs: GUILD_MEMBER_WINDOW_MS,
        gapMs: 10,
        concurrency: 10,
      }
    );
    return finish(ctx, "Cambio masivo de apodos finalizado.", {
      title: "Resumen de apodos",
      fields: [
        { name: "Apodo", value: value || "_Limpiado_", inline: true },
        { name: "Cambiados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
