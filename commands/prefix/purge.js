const { safeRun } = require("../../src/utils/apiSafe");
module.exports = {
  name: "purge",
  aliases: ["clear", "clean"],
  description: "Borra mensajes recientes (1-100).",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  botPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const amount = Number(ctx.args && ctx.args[0]);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return ctx.reply("Uso: `purge <1-100>`");
    }
    if (!ctx.channel || !ctx.channel.bulkDelete) return ctx.reply("Este canal no soporta purge.");
    try {
      const deleted = await safeRun(() => ctx.channel.bulkDelete(amount, true), { logger: ctx.logger, label: "prefix:purge" });
      if (!deleted) return ctx.reply("No pude borrar mensajes (permisos o mensajes muy antiguos).");
      const reply = await ctx.reply(`Borrados ${deleted.size} mensajes.`);
      if (reply && reply.delete) {
        setTimeout(() => reply.delete().catch(() => {}), 4000);
      }
      return reply;
    } catch (error) {
      ctx.logger.error("purge fallo", { error: error.message, guild: ctx.guild.id });
      return ctx.reply("No pude borrar mensajes (permisos o mensajes muy antiguos).");
    }
  },
};
