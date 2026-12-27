const { safeRun } = require("../../src/utils/apiSafe");
module.exports = {
  name: "say",
  description: "Hace que el bot repita un mensaje.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const text = (ctx.args || []).join(" ").trim();
    if (!text) return ctx.reply("Uso: `say <texto>`");
    if (text.length > 1800) return ctx.reply("Mensaje demasiado largo (max 1800).");
    if (ctx.message && ctx.message.deletable) {
      await safeRun(() => ctx.message.delete(), { logger: ctx.logger, label: "prefix:say:delete" });
    }
    return ctx.reply(text);
  },
};
