const { safeRun } = require("../../src/utils/apiSafe");
module.exports = {
  name: "slowmode",
  aliases: ["slow"],
  description: "Configura slowmode del canal (segundos).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    const seconds = Number(ctx.args && ctx.args[0]);
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600) {
      return ctx.reply("Uso: `slowmode <0-21600>`");
    }
    const ok = await safeRun(
      () => ctx.channel.setRateLimitPerUser(seconds, `Slowmode por ${ctx.user.tag}`),
      { logger: ctx.logger, label: "prefix:slowmode" }
    );
    return ok !== null ? ctx.reply(`Slowmode configurado a ${seconds}s.`) : ctx.reply("No pude cambiar el slowmode.");
  },
};
