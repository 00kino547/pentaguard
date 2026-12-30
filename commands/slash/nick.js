const { PermissionFlagsBits, MessageFlags } = require("discord.js");
const { getMember, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "nick",
  description: "Cambia el apodo de un usuario.",
  options: [
    { name: "usuario", description: "Usuario objetivo", type: 6, required: true },
    { name: "apodo", description: "Nuevo apodo (usa 'clear' para limpiar)", type: 3, required: true },
  ],
  async execute(ctx) {
    if (!ctx.guild) return ctx.reply({ content: "Solo en servidores.", flags: MessageFlags.Ephemeral });
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageNicknames)) return ctx.reply({ content: "Te falta permiso: MANAGE_NICKNAMES", flags: MessageFlags.Ephemeral });
    const userId = String(ctx.getOption("usuario"));
    const nick = String(ctx.getOption("apodo") || "").trim();
    const member = await getMember(ctx.guild, userId, { logger: ctx.logger });
    if (!member) return ctx.reply({ content: "No encontre al usuario.", flags: MessageFlags.Ephemeral });

    const result = await safeRun(
      () => member.setNickname(nick.toLowerCase() === "clear" ? null : nick.slice(0, 32), `Nick por ${ctx.user.tag}`).then(() => true),
      { logger: ctx.logger, label: "slash:nick" }
    );
    return result
      ? ctx.reply({ content: `Apodo actualizado para ${member.user.tag}.` })
      : ctx.reply({ content: "No pude cambiar el apodo.", flags: MessageFlags.Ephemeral });
  },
};
