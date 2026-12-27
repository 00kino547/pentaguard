const { safeRun } = require("../../src/utils/apiSafe");
const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "nick",
  description: "Cambia el apodo de un usuario. Uso: nick @usuario <apodo|clear>",
  guildOnly: true,
  userPerms: ["MANAGE_NICKNAMES"],
  botPerms: ["MANAGE_NICKNAMES"],
  async execute(ctx) {
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply("Uso: `nick @usuario <apodo|clear>`");
    const nick = (ctx.args.slice(1).join(" ") || "").trim();
    if (!nick) return ctx.reply("Uso: `nick @usuario <apodo|clear>`");
    try {
      const ok = await safeRun(
        () => member.setNickname(nick.toLowerCase() === "clear" ? null : nick.slice(0, 32), `Nick por ${ctx.user.tag}`).then(() => true),
        { logger: ctx.logger, label: "prefix:nick" }
      );
      if (!ok) return ctx.reply("No pude cambiar el apodo.");
      return ctx.reply(`Apodo actualizado para ${member.user.tag}.`);
    } catch (error) {
      ctx.logger.error("nick fallo", { error: error.message });
      return ctx.reply("No pude cambiar el apodo.");
    }
  },
};
