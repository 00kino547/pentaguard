module.exports = {
  name: "membercount",
  aliases: ["members", "count"],
  description: "Muestra cantidad de miembros del servidor.",
  guildOnly: true,
  async execute(ctx) {
    const g = ctx.guild;
    const bots = g.members.cache.filter((m) => m.user.bot).size;
    const humans = Math.max(0, g.memberCount - bots);
    return ctx.reply(`Miembros: **${g.memberCount}** (humanos aprox: **${humans}**, bots en cache: **${bots}**)`);
  },
};
