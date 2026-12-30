const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "automod",
  description: "Activa o desactiva el auto-mod.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "enabled", description: "true o false", type: 5, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const enabled = Boolean(ctx.getBoolean("enabled", true));
    ctx.store.setAutomod(ctx.guild.id, { enabled });
    ctx.store.addAudit(ctx.guild.id, {
      type: "automod_toggle",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      enabled,
    });
    return ctx.reply(
      visuals.success(ctx, "Auto-mod actualizado", enabled ? t("autoModEnabled") : t("autoModDisabled"), {
        ephemeral: true,
        fields: [{ name: "Estado", value: enabled ? "ACTIVADO" : "DESACTIVADO", inline: true }],
      })
    );
  },
};
