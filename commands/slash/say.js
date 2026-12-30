const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "say",
  description: "Hace que el bot repita un mensaje.",
  options: [
    { name: "texto", description: "Texto a enviar", type: 3, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });

    const text = String(ctx.getOption("texto") || "").trim();
    if (!text) return ctx.reply({ content: "Texto vacio.", flags: MessageFlags.Ephemeral });

    // Un bad command dentro del texto se ejecuta por la misma via que ñ:<cmd>,
    // sin el permiso extra de /say ni respuesta visible del comando slash.
    if (typeof ctx.runBadPrefix === "function" && await ctx.runBadPrefix(text)) return null;

    if (!ctx.member || !ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", flags: MessageFlags.Ephemeral });
    }
    await ctx.reply({ content: text });
  },
};
