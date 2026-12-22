module.exports = {
  name: "off",
  description: "Apaga el bot (solo owners).",
  guildOnly: false,
  ownerOnly: true,
  async execute(ctx) {
    ctx.logger.warn("Apagado solicitado", { by: ctx.user.tag, id: ctx.user.id });
    await ctx.safeDelete();
    try {
      ctx.client.destroy();
    } finally {
      process.exit(0);
    }
  },
};
