const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "warn",
  description: "Registra una advertencia para un usuario.",
  options: [
    { name: "usuario", description: "Usuario a advertir", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false }
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", flags: MessageFlags.Ephemeral });
    }
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || "Sin razon").slice(0, 300);
    const warning = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: user.id,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      ts: Date.now(),
    };
    ctx.store.addWarning(ctx.guild.id, warning);
    ctx.store.addModlog(ctx.guild.id, { type: "warn", ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: user.id, reason });
    const total = ctx.store.listWarnings(ctx.guild.id, user.id).length;
    return ctx.reply({ content: `Advertencia registrada para ${user.tag}. Total: **${total}**. Razon: ${reason}` });
  },
};
