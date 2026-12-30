const { RAID_BYPASS_TEXT, defer, finish, getTextChannels, spamChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const MESSAGES_PER_CHANNEL = 10;

module.exports = {
  name: "bad_bypass",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:bypass ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = getTextChannels(ctx.guild);
    await runBounded(channels, (channel) => channel.setName(strings.channelNames.bypass), {
      logger: ctx.logger,
      label: "slash_bad_bypass:rename"
    });
    if (channels.length > 0) {
      await spamChannels(channels, RAID_BYPASS_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_bypass", ctx.logger);
    }
    return finish(ctx, `bad_bypass completado. Canales: ${channels.length}.`);
  },
};
