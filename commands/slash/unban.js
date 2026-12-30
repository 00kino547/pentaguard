const { PermissionFlagsBits, MessageFlags } = require("discord.js");
const { getUser, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "unban",
  description: "Desbanea un usuario por ID.",
  options: [
    { name: "id", description: "ID del usuario", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.BanMembers)) return ctx.reply({ content: "Te falta permiso: BAN_MEMBERS", flags: MessageFlags.Ephemeral });
    const id = String(ctx.getString("id", true) || "").trim();
    const reason = String(ctx.getString("razon") || `Unban por ${ctx.user.tag}`);
    const user = await getUser(ctx.client, id, { logger: ctx.logger });
    if (!user) return ctx.reply({ content: "No pude desbanear ese ID.", flags: MessageFlags.Ephemeral });
    const result = await safeRun(() => ctx.guild.members.unban(user.id, reason).then(() => true), {
      logger: ctx.logger,
      label: "slash:unban",
    });
    return result
      ? ctx.reply({ content: `Desbaneado: ${user.tag} (${user.id})` })
      : ctx.reply({ content: "No pude desbanear ese ID.", flags: MessageFlags.Ephemeral });
  },
};
