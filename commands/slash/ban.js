const { PermissionFlagsBits, MessageFlags } = require("discord.js");
const { getMember, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "ban",
  description: "Banea a un miembro.",
  options: [
    { name: "usuario", description: "Miembro a banear", type: 6, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.BanMembers)) return ctx.reply({ content: "Te falta permiso: BAN_MEMBERS", flags: MessageFlags.Ephemeral });
    const user = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon") || `Ban por ${ctx.user.tag}`);
    const member = await getMember(ctx.guild, user.id, { logger: ctx.logger });
    if (!member) return ctx.reply({ content: "No encontre al miembro.", flags: MessageFlags.Ephemeral });
    if (!member.bannable) return ctx.reply({ content: "No puedo banear a ese miembro.", flags: MessageFlags.Ephemeral });

    const result = await safeRun(() => member.ban({ reason }).then(() => true), {
      logger: ctx.logger,
      label: "slash:ban",
    });
    return result
      ? ctx.reply({ content: `Baneado: ${member.user.tag}` })
      : ctx.reply({ content: "No pude banear al miembro.", flags: MessageFlags.Ephemeral });
  },
};
