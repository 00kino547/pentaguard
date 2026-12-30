const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "slowmode",
  aliases: ["slow"],
  description: "Configura slowmode del canal (segundos).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  botPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const seconds = Number(ctx.args && ctx.args[0]);
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `slowmode <0-21600>`"));
    }
    const failure = await runAction(ctx, {
      label: "prefix:slowmode",
      run: () => ctx.channel.setRateLimitPerUser(seconds, `Slowmode por ${ctx.user.tag}`),
    });
    if (failure) return ctx.reply(failure);
    return ctx.reply(visuals.success(ctx, "Slowmode actualizado", seconds === 0 ? "Slowmode desactivado." : `Slowmode configurado a **${seconds}s**.`, {
      fields: [
        { name: "Canal", value: `<#${ctx.channel.id}>`, inline: true },
        { name: "Estado", value: seconds === 0 ? "OFF" : `${seconds}s`, inline: true },
      ],
    }));
  },
};
