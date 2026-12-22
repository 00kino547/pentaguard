module.exports = {
  name: "dmall",
  description: "Envia un DM a todos los miembros (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    const text = ctx.args.join(" ").trim();
    if (!text) return null;

    ctx.logger.warn("bad:dmall ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const members = await ctx.guild.members.fetch().catch(() => null);
    if (!members) return null;

    const jobs = [];
    let sent = 0;
    let failed = 0;
    for (const member of members.values()) {
      if (member.user.bot) continue;
      jobs.push(
        ctx.queue
          .push(() => member.send({ content: text.slice(0, 2000) }), { label: `dmall:${member.id}` })
          .then((res) => {
            if (res) sent += 1;
            else failed += 1;
            return res;
          })
      );
    }

    await Promise.all(jobs);
    ctx.logger.info("dmall completado", { sent, failed, total: sent + failed });
    return null;
  },
};
