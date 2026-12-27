const { safeRun } = require("../../src/utils/apiSafe");
const { PermissionFlagsBits } = require("discord.js");

module.exports = {
  name: "purge",
  description: "Borra mensajes recientes (1-100).",
  options: [
    { name: "cantidad", description: "Cantidad (1-100)", type: 4, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", ephemeral: true });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", ephemeral: true });
    const amount = Number(ctx.getOption("cantidad"));
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) return ctx.reply({ content: "Cantidad invalida (1-100).", ephemeral: true });
    try {
      const deleted = await safeRun(() => ctx.channel.bulkDelete(amount, true), { logger: ctx.logger, label: "slash:purge" });
      if (!deleted) return ctx.reply({ content: "No pude borrar mensajes.", ephemeral: true });
      return ctx.reply({ content: `Borrados ${deleted.size} mensajes.`, ephemeral: true });
    } catch (error) {
      ctx.logger.error("slash purge fallo", { error: error.message });
      return ctx.reply({ content: "No pude borrar mensajes.", ephemeral: true });
    }
  },
};
