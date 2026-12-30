const { getMembers } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const { raid: strings } = require("../../src/utils/strings");

const GUILD_MEMBER_BURST = 10;
const GUILD_MEMBER_WINDOW_MS = 1000;

module.exports = {
  name: "massnick",
  description: "Cambia el apodo de todos los miembros (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    const nick = ctx.args.join(" ").trim();
    if (!nick) return null;
    const value = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);

    ctx.logger.warn("bad:massnick ejecutado", { guild: ctx.guild.id, by: ctx.user.id, nick: value });
    const members = (await getMembers(ctx.guild, { logger: ctx.logger, force: true })).filter(
      (member) => member && member.manageable
    );
    if (members.length === 0) return null;

    // Las rutas de miembros comparten bucket por guild_id: se espacian a nivel de guild.
    const tasks = roundRobinTasks(members, 1, () => ctx.guild.id);
    const result = await runBucketBounded(
      tasks,
      ({ item }) => item.setNickname(value, strings.reasons.massnick),
      {
        logger: ctx.logger,
        label: "massnick",
        burst: GUILD_MEMBER_BURST,
        windowMs: GUILD_MEMBER_WINDOW_MS,
        gapMs: 10,
        concurrency: 10,
      }
    );
    ctx.logger.info("massnick completado", { changed: result.ok, failed: result.failed });
    return null;
  },
};
