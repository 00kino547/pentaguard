const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "clearwarnings",
  description: "Limpia advertencias de un usuario.",
  options: [
    { name: "usuario", description: "Usuario", type: 6, required: true }
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", flags: MessageFlags.Ephemeral });
    }
    const user = ctx.getUserOption("usuario", true);
    const removed = ctx.store.clearWarnings(ctx.guild.id, user.id);
    ctx.store.addModlog(ctx.guild.id, { type: "clearwarnings", ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: user.id, removed });
    return ctx.reply({ content: `Advertencias eliminadas para ${user.tag}: **${removed}**` });
  },
};
