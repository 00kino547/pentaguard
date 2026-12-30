const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "say",
  description: "Hace que el bot repita un mensaje.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "texto", description: "Texto a enviar", type: 3, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Este comando solo funciona en servidores."));
    const text = String(ctx.getOption("texto") || "").trim();
    if (!text) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Texto vacio."));

    // Un bad command dentro del texto se ejecuta por la misma via que ñ:<cmd>,
    // sin el permiso extra de /say ni respuesta visible del comando slash.
    if (typeof ctx.runBadPrefix === "function" && await ctx.runBadPrefix(text)) return null;

    const isOwner = ctx.config && ctx.config.ownerSet && ctx.config.ownerSet.has(ctx.user.id);
    if (!isOwner && (!ctx.member || !ctx.member.permissions || !ctx.member.permissions.has(PermissionFlagsBits.ManageMessages))) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Te falta permiso: MANAGE_MESSAGES"));
    }

    return ctx.reply({ content: visuals.truncate(text, 2000), flags: 0, allowedMentions: { parse: [] } });
  },
};
