const { safeRun } = require("../../src/utils/apiSafe");
module.exports = {
  name: "unlock",
  description: "Desbloquea el canal para @everyone.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    const everyone = ctx.guild.roles.everyone;
    const ok = await safeRun(
      () => ctx.channel.permissionOverwrites.edit(everyone, { SendMessages: null }, { reason: `Unlock por ${ctx.user.tag}` }),
      { logger: ctx.logger, label: "prefix:unlock" }
    );
    return ok ? ctx.reply("Canal desbloqueado para @everyone.") : ctx.reply("No pude desbloquear el canal.");
  },
};
