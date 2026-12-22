const { pickMember } = require("../../src/utils/common");

module.exports = {
  name: "warn",
  description: "Registra una advertencia para un usuario.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply("Uso: `warn @usuario [razon]`");
    const reason = (ctx.args.slice(1).join(" ") || "Sin razon").slice(0, 300);
    const warning = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: member.id,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      ts: Date.now(),
    };
    ctx.store.addWarning(ctx.guild.id, warning);
    ctx.store.addModlog(ctx.guild.id, { type: "warn", ts: Date.now(), guildId: ctx.guild.id, moderatorId: ctx.user.id, targetId: member.id, reason });
    const total = ctx.store.listWarnings(ctx.guild.id, member.id).length;
    ctx.logger.info("warn creado", { guild: ctx.guild.id, user: member.id, by: ctx.user.id, total });
    return ctx.reply(`Advertencia registrada para ${member.user.tag}. Total: **${total}**. Razon: ${reason}`);
  },
};
