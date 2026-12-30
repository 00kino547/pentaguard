const { safeRun } = require("../../src/utils/apiSafe");
const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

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
    const embed = visuals.makeEmbed(ctx, {
      kind: "warning",
      title: "Reporte recibido",
      thumbnail: target.displayAvatarURL ? target.displayAvatarURL({ size: 128 }) : null,
      fields: [
        { name: "Reportado", value: visuals.userTag(target), inline: false },
        { name: "Razon", value: reason, inline: false },
        { name: "Reportado por", value: visuals.userTag(ctx.user), inline: false },
      ],
    });

    if (!channel || typeof channel.send !== "function") {
      return ctx.reply(
        visuals.success(ctx, t("reportSent"), "Configura el canal con `/setreportchannel` para recibir los reportes.", {
          ephemeral: true,
        })
      );
    }

    await safeRun(() => channel.send(visuals.payload(embed)), { logger: ctx.logger, label: "slash:report:send" });
    return ctx.reply(visuals.success(ctx, t("reportSent"), "El equipo de moderacion ha sido notificado.", { ephemeral: true }));
  },
};
