const { RAID_FUCK_TEXT, defer, finish, safeCreateTextChannel, sendMany } = require("./_shared");

module.exports = {
  name: "bad_fuck",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS", "SEND_MESSAGES"],
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:fuck ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const jobs = [];
    for (let i = 0; i < 100; i += 1) {
      jobs.push(
        ctx.queue
          .push(() => safeCreateTextChannel(ctx.guild, "pwned-by-penta-guard"), {
            label: `slash_bad_fuck:create:${i}`,
          })
          .then((channel) => {
            if (!channel) return null;
            return sendMany(ctx.queue, channel, RAID_FUCK_TEXT, 20, "slash_bad_fuck");
          })
      );
    }
    const results = await Promise.all(jobs);
    const created = results.filter((r) => r !== null).length;
    return finish(ctx, `bad_fuck completado. Canales creados: ${created}.`);
  },
};
