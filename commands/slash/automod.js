const { MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");

module.exports = {
  name: "automod",
  description: "Activa o desactiva el auto-mod.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "enabled", description: "true o false", type: 5, required: true },
  ],
  async execute(ctx) {
    const enabled = Boolean(ctx.getBoolean("enabled", true));
    ctx.store.setAutomod(ctx.guild.id, { enabled });
    ctx.store.addAudit(ctx.guild.id, {
      type: "automod_toggle",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      enabled,
    });
    return ctx.reply({
      content: enabled ? t("autoModEnabled") : t("autoModDisabled"),
      flags: MessageFlags.Ephemeral,
    });
  },
};
