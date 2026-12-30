const { safeRun } = require("../../src/utils/apiSafe");
const { EmbedBuilder, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");

module.exports = {
  name: "report",
  description: "Reporta a un usuario. Va a un canal de mods.",
  guildOnly: true,
  options: [
    { name: "usuario", description: "Usuario reportado", type: 6, required: true },
    { name: "razon", description: "Razon del reporte", type: 3, required: true },
  ],
  async execute(ctx) {
    const target = ctx.getUserOption("usuario", true);
    const reason = String(ctx.getString("razon", true) || "").slice(0, 500);

    ctx.store.addModlog(ctx.guild.id, {
      type: "report",
      ts: Date.now(),
      by: ctx.user.id,
      byTag: ctx.user.tag,
      targetId: target.id,
      targetTag: target.tag,
      reason,
    });

    ctx.store.addAudit(ctx.guild.id, {
      type: "report",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      targetId: target.id,
      reason,
    });

    const reportChannelId = ctx.store.getReportChannel(ctx.guild.id);
    const channel = reportChannelId ? ctx.client.channels.cache.get(reportChannelId) : null;

    if (!channel || typeof channel.send !== "function") {
      return ctx.reply({
        content: `${t("reportSent")} (configura el canal con \`/setreportchannel\`).`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const embed = new EmbedBuilder()
      .setTitle("Reporte recibido")
      .setColor(0xe67e22)
      .addFields(
        { name: "Reportado", value: `${target.tag} (${target.id})`, inline: false },
        { name: "Razon", value: reason, inline: false },
        { name: "Reportado por", value: `${ctx.user.tag} (${ctx.user.id})`, inline: false }
      )
      .setTimestamp(new Date());

    await safeRun(() => channel.send({ embeds: [embed] }), { logger: ctx.logger, label: "slash:report:send" });
    return ctx.reply({ content: t("reportSent"), flags: MessageFlags.Ephemeral });
  },
};
