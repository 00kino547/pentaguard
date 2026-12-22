const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "say",
  description: "Hace que el bot repita un mensaje.",
  options: [
    { name: "texto", description: "Texto a enviar", type: 3, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member || !ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", ephemeral: true });
    }
    const text = String(ctx.getOption("texto") || "").trim();
    if (!text) return ctx.reply({ content: "Texto vacio.", ephemeral: true });
    await ctx.reply({ content: text });
  },
};
