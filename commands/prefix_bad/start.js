const { ChannelType } = require("discord.js");
const { deleteChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const CHANNEL_COUNT = 50;

module.exports = {
  name: "start",
  description: "Borra canales y crea nuevos (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:start ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await deleteChannels(channels, ctx.logger, "start");

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () => ctx.guild.channels.create({ name: strings.channelNames.start, type: ChannelType.GuildText }),
      { logger: ctx.logger, label: "start:create" }
    );
    ctx.logger.info("start completado", { created: result.ok, failed: result.failed });
    return null;
  },
};
