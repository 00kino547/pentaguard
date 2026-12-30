const { safeRun } = require("../../src/utils/apiSafe");
const { PermissionFlagsBits, MessageFlags } = require("discord.js");

module.exports = {
  name: "purge",
  description: "Borra mensajes recientes (1-100).",
  options: [
    { name: "cantidad", description: "Cantidad (1-100)", type: 4, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild || !ctx.channel) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageMessages)) return ctx.reply({ content: "Te falta permiso: MANAGE_MESSAGES", flags: MessageFlags.Ephemeral });
    const amount = Number(ctx.getOption("cantidad"));
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) return ctx.reply({ content: "Cantidad invalida (1-100).", flags: MessageFlags.Ephemeral });
    try {
      const deleted = await safeRun(() => ctx.channel.bulkDelete(amount, true), { logger: ctx.logger, label: "slash:purge" });
      if (!deleted) return ctx.reply({ content: "No pude borrar mensajes.", flags: MessageFlags.Ephemeral });
      return ctx.reply({ content: `Borrados ${deleted.size} mensajes.`, flags: MessageFlags.Ephemeral });
    } catch (error) {
      ctx.logger.error("slash purge fallo", { error: error.message });
      return ctx.reply({ content: "No pude borrar mensajes.", flags: MessageFlags.Ephemeral });
    }
  },
};
