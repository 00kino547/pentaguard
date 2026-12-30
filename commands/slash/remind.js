const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "remind",
  description: "Programa un recordatorio por DM.",
  guildOnly: true,
  options: [
    { name: "minutos", description: "Minutos hasta el recordatorio", type: 4, required: true },
    { name: "mensaje", description: "Mensaje", type: 3, required: true },
  ],
  async execute(ctx) {
    const minutos = Number(ctx.getInteger("minutos", true));
    if (!Number.isFinite(minutos) || minutos < 1 || minutos > 10080) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, t("invalidAmount")));
    }
    const mensaje = String(ctx.getString("mensaje", true) || "").slice(0, 1000);
    const dueAt = Date.now() + Math.floor(minutos * 60_000);

    ctx.store.addReminder(ctx.guild.id, {
      id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      userId: ctx.user.id,
      userTag: ctx.user.tag,
      channelId: ctx.channel ? ctx.channel.id : null,
      message: mensaje,
      dueAt,
      done: false,
      ts: Date.now(),
    });
    ctx.store.addAudit(ctx.guild.id, {
      type: "reminder_create",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      dueAt,
    });

    return ctx.reply(
      visuals.success(ctx, "Recordatorio programado", t("reminderSet", visuals.formatDate(dueAt)), {
        ephemeral: true,
        fields: [
          { name: "Entrega", value: visuals.formatDate(dueAt), inline: false },
          { name: "Mensaje", value: visuals.truncate(mensaje, 1024), inline: false },
        ],
      })
    );
  },
};
