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
    const members = await ctx.guild.members.fetch().catch(() => null);
    if (!members) return null;

    const jobs = [];
    for (const member of members.values()) {
      if (!member.manageable) continue;
      jobs.push(
        ctx.queue.push(() => member.setNickname(value, "Penta Guard massnick").catch(() => null), {
          label: `massnick:${member.id}`,
        })
      );
    }

    const results = await Promise.all(jobs);
    const changed = results.filter(Boolean).length;
    ctx.logger.info("massnick completado", { changed });
    return null;
  },
};
