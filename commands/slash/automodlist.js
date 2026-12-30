const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "automodlist",
  description: "Muestra la configuracion de auto-mod.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const cfg = ctx.store.getAutomod(ctx.guild.id);
    const words = cfg.keywords || [];
    return ctx.reply(
      visuals.info(ctx, "Configuracion de auto-mod", "Reglas activas para este servidor.", {
        ephemeral: true,
        banner: false,
        fields: [
          { name: "Estado", value: cfg.enabled ? "ACTIVADO" : "DESACTIVADO", inline: true },
          { name: "Anti-spam", value: cfg.antispam === false ? "OFF" : "ON", inline: true },
          { name: "Anti-invites", value: cfg.antiInvites === false ? "OFF" : "ON", inline: true },
          { name: "Anti-menciones", value: cfg.antiMentions === false ? "OFF" : "ON", inline: true },
          { name: "Anti-links", value: cfg.antiLinks === false ? "OFF" : "ON", inline: true },
          { name: "Anti-raid", value: cfg.antiRaid === false ? "OFF" : `ON (${cfg.raidWindowMs || 10_000}ms / ${cfg.raidThreshold || 8} msgs)`, inline: true },
          { name: "Max menciones", value: visuals.inlineCode(cfg.maxMentions || 0), inline: true },
          { name: `Palabras (${words.length})`, value: words.length ? visuals.truncate(words.join(", "), 1024) : "Ninguna", inline: false },
        ],
      })
    );
  },
};
