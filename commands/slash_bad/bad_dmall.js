const { defer, finish } = require("./_shared");

module.exports = {
  name: "bad_dmall",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  options: [
    { name: "mensaje", description: "Mensaje", type: 3, required: true },
  ],
  async execute(ctx) {
    await defer(ctx);
    const text = String(ctx.getString("mensaje", true)).slice(0, 2000);
    ctx.logger.warn("slash bad:dmall ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const members = await ctx.guild.members.fetch().catch(() => null);
    if (!members) return finish(ctx, "bad_dmall fallo: no se pudieron obtener miembros.");

    const jobs = [];
    let sent = 0;
    let failed = 0;
    for (const member of members.values()) {
      if (member.user.bot) continue;
      jobs.push(
        ctx.queue
          .push(() => member.send({ content: text }), { label: `slash_bad_dmall:${member.id}` })
          .then((res) => {
            if (res) sent += 1;
            else failed += 1;
            return res;
          })
      );
    }

    await Promise.all(jobs);
    return finish(ctx, `bad_dmall completado. Enviados: ${sent}. Fallidos: ${failed}.`);
  },
};
