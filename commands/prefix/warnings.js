const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "warnings",
  aliases: ["warns"],
  description: "Muestra advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const member = (ctx.args && ctx.args.length ? pickMember(ctx.message, ctx.args) : ctx.member) || ctx.member;
    const warns = ctx.store.listWarnings(ctx.guild.id, member.id);
    if (!warns.length) return ctx.reply(`${member.user.tag} no tiene advertencias.`);
    const lines = warns.slice(-10).map((w, i) => {
      const date = new Date(w.ts).toISOString().slice(0, 10);
      return `${i + 1}. [${date}] ${w.reason} (por ${w.moderatorTag || w.moderatorId})`;
    });
    return ctx.reply(`Advertencias de ${member.user.tag} (${warns.length}):\n${lines.join("\n")}`);
  },
};
