const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

const TOGGLES = {
  antispam: "antispam",
  antiinvites: "antiInvites",
  antimentions: "antiMentions",
  antilinks: "antiLinks",
  antiraid: "antiRaid",
};

module.exports = {
  name: "automodconfig",
  description: "Configura los filtros de auto-mod (antispam, invites, menciones, links, raid).",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "filtro", description: "Filtro a configurar", type: 3, required: true, choices: Object.keys(TOGGLES).map((k) => ({ name: k, value: k })) },
    { name: "enabled", description: "Activar o desactivar", type: 5, required: true },
    { name: "ventana_ms", description: "Ventana anti-raid en ms (1000-60000)", type: 4, required: false, min_value: 1000, max_value: 60000 },
    { name: "umbral", description: "Mensajes maximos en la ventana (3-50)", type: 4, required: false, min_value: 3, max_value: 50 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const key = TOGGLES[String(ctx.getString("filtro", true)).toLowerCase()];
    const enabled = Boolean(ctx.getBoolean("enabled", true));
    const patch = { [key]: enabled };
    if (key === "antiRaid") {
      const windowMs = Number(ctx.getInteger("ventana_ms", false));
      const threshold = Number(ctx.getInteger("umbral", false));
      if (windowMs) patch.raidWindowMs = Math.max(1000, Math.min(60_000, windowMs));
      if (threshold) patch.raidThreshold = Math.max(3, Math.min(50, threshold));
    }
    ctx.store.setAutomod(ctx.guild.id, patch);
    ctx.store.addAudit(ctx.guild.id, { type: "automod_config", by: ctx.user.id, byTag: ctx.user.tag, patch });

    return ctx.reply(
      visuals.success(ctx, "Auto-mod configurado", `Filtro **${key}** ${enabled ? "activado" : "desactivado"}.`, {
        ephemeral: true,
        fields: Object.entries(patch).map(([k, v]) => ({ name: k, value: visuals.inlineCode(v), inline: true })),
      })
    );
  },
};
