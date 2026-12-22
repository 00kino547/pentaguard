const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "ban",
  description: "Banea a un miembro.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  botPerms: ["BAN_MEMBERS"],
  async execute(ctx) {
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply("Uso: `ban @usuario [razon]`");
    if (!member.bannable) return ctx.reply("No puedo banear a ese miembro.");
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Ban por ${ctx.user.tag}`;
    try {
      await member.ban({ reason });
      return ctx.reply(`Baneado: ${member.user.tag}`);
    } catch (error) {
      ctx.logger.error("ban fallo", { error: error.message });
      return ctx.reply("No pude banear al miembro.");
    }
  },
};
