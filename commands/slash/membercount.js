const { MessageFlags } = require("discord.js");
module.exports = {
  name: "membercount",
  description: "Muestra cantidad de miembros del servidor.",
  async execute(ctx) {
    const g = ctx.guild;
    if (!g) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    const bots = g.members.cache.filter((m) => m.user && m.user.bot).size;
    const humans = Math.max(0, g.memberCount - bots);
    return ctx.reply({ content: `Miembros: **${g.memberCount}** (humanos aprox: **${humans}**, bots en cache: **${bots}**)` });
  },
};
