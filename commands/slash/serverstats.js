const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild } = require("../../src/utils/safeCommand");

module.exports = {
  name: "serverstats",
  description: "Resumen estadistico del servidor.",
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const g = ctx.guild;
    const channels = g.channels.cache;
    const text = channels.filter((c) => c.type === ChannelType.GuildText).size;
    const voice = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
    const bots = g.members.cache.filter((m) => m.user && m.user.bot).size;
    const humans = Math.max(0, g.memberCount - bots);
    const boosts = g.premiumSubscriptionCount || 0;
    const cases = ctx.store.caseStats(g.id, 30);
    return ctx.reply(
      visuals.info(ctx, "Estadisticas del servidor", `Resumen de **${g.name}**.`, {
        banner: true,
        thumbnail: g.iconURL({ size: 128 }),
        fields: [
          { name: "Miembros", value: visuals.inlineCode(g.memberCount), inline: true },
          { name: "Humanos", value: visuals.inlineCode(humans), inline: true },
          { name: "Bots", value: visuals.inlineCode(bots), inline: true },
          { name: "Roles", value: visuals.inlineCode(g.roles.cache.size), inline: true },
          { name: "Canales", value: `Texto ${text} · Voz ${voice}`, inline: true },
          { name: "Boosts", value: visuals.inlineCode(boosts), inline: true },
          { name: "Casos (30d)", value: visuals.inlineCode(cases.total), inline: true },
          { name: "Creado", value: visuals.formatDate(g.createdAt), inline: true },
        ],
      })
    );
  },
};
