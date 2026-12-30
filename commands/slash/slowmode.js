const { safeRun } = require("../../src/utils/apiSafe");
const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "slowmode",
  description: "Configura slowmode del canal.",
  options: [
    { name: "segundos", description: "0-21600", type: 4, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageChannels)) return ctx.reply({ content: "Te falta permiso: MANAGE_CHANNELS", flags: MessageFlags.Ephemeral });
    const seconds = Number(ctx.getOption("segundos"));
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600) return ctx.reply({ content: "Valor invalido (0-21600).", flags: MessageFlags.Ephemeral });
    const ok = await safeRun(
      () => ctx.channel.setRateLimitPerUser(seconds, `Slowmode por ${ctx.user.tag}`),
      { logger: ctx.logger, label: "slash:slowmode" }
    );
    return ok !== null
      ? ctx.reply({ content: `Slowmode configurado a ${seconds}s.` })
      : ctx.reply({ content: "No pude cambiar el slowmode.", flags: MessageFlags.Ephemeral });
  },
};
