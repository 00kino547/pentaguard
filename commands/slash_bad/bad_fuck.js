const { RAID_FUCK_TEXT, defer, finish, safeCreateTextChannel, sendMany } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

const CHANNEL_COUNT = 100;
const MESSAGES_PER_CHANNEL = 20;

module.exports = {
  name: "bad_fuck",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:fuck ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      async () => {
        const channel = await safeCreateTextChannel(ctx.guild, strings.channelNames.fuck, ctx.logger, "slash_bad_fuck:create");
        if (!channel) throw new Error("no se pudo crear canal");
        await sendMany(channel, RAID_FUCK_TEXT, MESSAGES_PER_CHANNEL, "slash_bad_fuck", ctx.logger);
        return channel;
      },
      { logger: ctx.logger, label: "slash_bad_fuck" }
    );
    return finish(ctx, `bad_fuck completado. Canales creados: ${result.ok}.`);
  },
};
