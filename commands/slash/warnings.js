const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "warnings",
  description: "Muestra advertencias de un usuario.",
  options: [
    { name: "usuario", description: "Usuario a consultar", type: 6, required: false }
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", flags: MessageFlags.Ephemeral });
    }
    const user = ctx.getUserOption("usuario") || ctx.user;
    const warns = ctx.store.listWarnings(ctx.guild.id, user.id);
    if (!warns.length) return ctx.reply({ content: `${user.tag} no tiene advertencias.` });
    const lines = warns.slice(-10).map((w, i) => {
      const date = new Date(w.ts).toISOString().slice(0, 10);
      return `${i + 1}. [${date}] ${w.reason} (por ${w.moderatorTag || w.moderatorId})`;
    });
    return ctx.reply({ content: `Advertencias de ${user.tag} (${warns.length}):\n${lines.join("\n")}` });
  },
};
