const { getUser, safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "unban",
  description: "Desbanea un usuario por ID.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  botPerms: ["BAN_MEMBERS"],
  async execute(ctx) {
    const id = (ctx.args && ctx.args[0] || "").replace(/[<@!>]/g, "");
    if (!id) return ctx.reply("Uso: `unban <id>`");
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Unban por ${ctx.user.tag}`;
    const user = await getUser(ctx.client, id, { logger: ctx.logger });
    if (!user) return ctx.reply("No pude desbanear ese ID (revisa permisos/ID).");
    const result = await safeRun(() => ctx.guild.members.unban(user.id, reason).then(() => true), {
      logger: ctx.logger,
      label: "prefix:unban",
    });
    return result
      ? ctx.reply(`Desbaneado: ${user.tag} (${user.id})`)
      : ctx.reply("No pude desbanear ese ID (revisa permisos/ID).");
  },
};
