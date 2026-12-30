const { MessageFlags } = require("discord.js");
module.exports = {
  name: "automodlist",
  description: "Muestra la configuracion de auto-mod.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    const cfg = ctx.store.getAutomod(ctx.guild.id);
    return ctx.reply({
      content: [
        `Enabled: ${cfg.enabled ? "true" : "false"}`,
        `Max menciones: ${cfg.maxMentions}`,
        `Palabras: ${(cfg.keywords || []).length ? cfg.keywords.join(", ") : "ninguna"}`,
      ].join("\n"),
      flags: MessageFlags.Ephemeral,
    });
  },
};
