const { RAID_IMAGE, defer, finish } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_server",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:server ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await safeRun(() => ctx.guild.setName(strings.serverName), {
      logger: ctx.logger,
      label: "slash_bad_server:name",
    });
    await safeRun(() => ctx.guild.setIcon(RAID_IMAGE), {
      logger: ctx.logger,
      label: "slash_bad_server:icon",
    });
    return finish(ctx, "bad_server completado.");
  },
};
