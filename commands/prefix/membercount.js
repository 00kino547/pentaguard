const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "membercount",
  aliases: ["members", "count"],
  description: "Muestra cantidad de miembros del servidor.",
  guildOnly: true,
  async execute(ctx) {
    const g = ctx.guild;
    const bots = g.members.cache.filter((m) => m.user && m.user.bot).size;
    const humans = Math.max(0, g.memberCount - bots);
    return ctx.reply(
      visuals.info(ctx, "Miembros del servidor", `Poblacion actual de **${g.name}**.`, {
        banner: true,
        thumbnail: g.iconURL({ size: 128 }),
        fields: [
          { name: "Total", value: visuals.inlineCode(g.memberCount), inline: true },
          { name: "Humanos (aprox.)", value: visuals.inlineCode(humans), inline: true },
          { name: "Bots en cache", value: visuals.inlineCode(bots), inline: true },
        ],
      })
    );
  },
};
