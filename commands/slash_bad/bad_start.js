const { ChannelType } = require("discord.js");
const { defer, finish, deleteChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

const CHANNEL_COUNT = 50;

module.exports = {
  name: "bad_start",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:start ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await deleteChannels(channels, ctx.logger, "slash_bad_start");

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () => ctx.guild.channels.create({ name: "raidedbypentaguard", type: ChannelType.GuildText }),
      { logger: ctx.logger, label: "slash_bad_start:create" }
    );
    return finish(ctx, `bad_start completado. Canales creados: ${result.ok}.`);
  },
};
