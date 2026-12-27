const { broadcastDm } = require("../../src/utils/dmBroadcast");

module.exports = {
  name: "dmall",
  description: "Envia un DM a todos los miembros (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    const text = ctx.args.join(" ").trim();
    if (!text) return null;

    ctx.logger.warn("bad:dmall ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    await broadcastDm({
      guild: ctx.guild,
      text,
      repeats: 1,
      logger: ctx.logger,
      label: "dmall",
    });
    return null;
  },
};
