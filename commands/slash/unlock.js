const { safeRun } = require("../../src/utils/apiSafe");
const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "unlock",
  description: "Desbloquea el canal para @everyone.",
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageChannels)) return ctx.reply({ content: "Te falta permiso: MANAGE_CHANNELS", ephemeral: true });
    const ok = await safeRun(
      () => ctx.channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: null }, { reason: `Unlock por ${ctx.user.tag}` }),
      { logger: ctx.logger, label: "slash:unlock" }
    );
    return ok
      ? ctx.reply({ content: "Canal desbloqueado para @everyone." })
      : ctx.reply({ content: "No pude desbloquear el canal.", ephemeral: true });
  },
};
