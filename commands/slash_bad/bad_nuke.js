const { RAID_TEXT, raidPayload, defer, finish, deleteChannels, safeCreateTextChannel } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_nuke",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:nuke ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await deleteChannels(channels, ctx.logger, "slash_bad_nuke");

    const channel = await safeCreateTextChannel(ctx.guild, strings.channelNames.nuke, ctx.logger, "slash_bad_nuke:create");
    if (channel) {
      await safeRun(() => channel.send(raidPayload(RAID_TEXT, { ctx })), { logger: ctx.logger, label: "slash_bad_nuke:send" });
    }
    return finish(ctx, "bad_nuke completado.");
  },
};
