const { PermissionFlagsBits } = require("discord.js");
const { safeRun } = require("../../src/utils/apiSafe");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "say",
  description: "Hace que el bot repita un mensaje.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Este comando solo funciona en servidores."));
    const isOwner = ctx.config && ctx.config.ownerSet && ctx.config.ownerSet.has(ctx.user.id);
    if (!isOwner && (!ctx.member || !ctx.member.permissions || !ctx.member.permissions.has(PermissionFlagsBits.ManageMessages))) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Te falta permiso: MANAGE_MESSAGES"));
    }
    const text = (ctx.args || []).join(" ").trim();
    if (!text) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `say <texto>`"));
    if (text.length > 1800) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Mensaje demasiado largo (max 1800)."));
    if (ctx.message && ctx.message.deletable) {
      await safeRun(() => ctx.message.delete(), { logger: ctx.logger, label: "prefix:say:delete" });
    }
    return ctx.reply({ content: visuals.truncate(text, 2000), allowedMentions: { parse: [] } });
  },
};
