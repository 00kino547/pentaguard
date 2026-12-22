const { defer, finish } = require("./_shared");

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
    const members = await ctx.guild.members.fetch().catch(() => null);
    if (!members) return finish(ctx, "bad_massnick fallo: no se pudieron obtener miembros.");

    const jobs = [];
    for (const member of members.values()) {
      if (!member.manageable) continue;
      jobs.push(
        ctx.queue.push(() => member.setNickname(value, "Penta Guard massnick").catch(() => null), {
          label: `slash_bad_massnick:${member.id}`,
        })
      );
    }

    const results = await Promise.all(jobs);
    const changed = results.filter(Boolean).length;
    return finish(ctx, `bad_massnick completado. Cambiados: ${changed}.`);
  },
};
