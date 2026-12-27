const { safeRun } = require("../../src/utils/apiSafe");
const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "kick",
  description: "Expulsa a un miembro.",
  guildOnly: true,
  userPerms: ["KICK_MEMBERS"],
  botPerms: ["KICK_MEMBERS"],
  async execute(ctx) {
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply("Uso: `kick @usuario [razon]`");
    if (!member.kickable) return ctx.reply("No puedo expulsar a ese miembro.");
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Kick por ${ctx.user.tag}`;
    try {
      const ok = await safeRun(() => member.kick(reason).then(() => true), { logger: ctx.logger, label: "prefix:kick" });
      if (!ok) return ctx.reply("No pude expulsar al miembro.");
      return ctx.reply(`Expulsado: ${member.user.tag}`);
    } catch (error) {
      ctx.logger.error("kick fallo", { error: error.message });
      return ctx.reply("No pude expulsar al miembro.");
    }
  },
};
