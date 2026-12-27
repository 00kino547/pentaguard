const { safeRun } = require("../../src/utils/apiSafe");
module.exports = {
  name: "lock",
  description: "Bloquea el canal para @everyone.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    const everyone = ctx.guild.roles.everyone;
    const ok = await safeRun(
      () => ctx.channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason: `Lock por ${ctx.user.tag}` }),
      { logger: ctx.logger, label: "prefix:lock" }
    );
    return ok ? ctx.reply("Canal bloqueado para @everyone.") : ctx.reply("No pude bloquear el canal.");
  },
};
