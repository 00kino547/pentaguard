const { defer, finish } = require("./_shared");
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
    await defer(ctx);
    const nick = String(ctx.getString("apodo", true)).trim();
    const value = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);

    ctx.logger.warn("slash bad:massnick ejecutado", { guild: ctx.guild.id, by: ctx.user.id, nick: value });
    const members = (await getMembers(ctx.guild, { logger: ctx.logger, force: true })).filter(
      (member) => member && member.manageable
    );
    if (members.length === 0) return finish(ctx, "bad_massnick fallo: no se pudieron obtener miembros.");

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
    return finish(ctx, `bad_massnick completado. Cambiados: ${result.ok}.`);
  },
};
