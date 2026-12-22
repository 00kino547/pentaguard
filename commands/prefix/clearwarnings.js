const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "clearwarnings",
  aliases: ["clearwarns", "delwarns"],
  description: "Limpia advertencias de un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply("Uso: `clearwarnings @usuario`");
    const removed = ctx.store.clearWarnings(ctx.guild.id, member.id);
    ctx.store.addModlog(ctx.guild.id, { type: "clearwarnings", ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: member.id, removed });
    return ctx.reply(`Advertencias eliminadas para ${member.user.tag}: **${removed}**`);
  },
};
