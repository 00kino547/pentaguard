const { finish } = require("./_shared");

module.exports = {
  name: "bad_help",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: false,
  async execute(ctx) {
    ctx.logger.info("Comando interno ejecutado", {
      cmd: ctx.commandName || "bad_help",
      guild: ctx.guild ? ctx.guild.id : null,
      user: ctx.user.id,
    });
    return finish(ctx, null);
  },
};
