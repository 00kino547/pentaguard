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
    try {
      const user = await ctx.client.users.fetch(id);
      await ctx.guild.members.unban(user.id, reason);
      return ctx.reply(`Desbaneado: ${user.tag} (${user.id})`);
    } catch (error) {
      ctx.logger.error("unban fallo", { error: error.message });
      return ctx.reply("No pude desbanear ese ID (revisa permisos/ID).");
    }
  },
};
