const { EmbedBuilder, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");

module.exports = {
  name: "queue",
  description: "Muestra el estado de la cola de tareas.",
  async execute(ctx) {
    const embed = new EmbedBuilder()
      .setTitle(t("queueTitle"))
      .setColor(0x1abc9c)
      .addFields(
        { name: "Items", value: String(ctx.queue.size()), inline: true },
        { name: "Concurrency", value: String(ctx.queue.concurrency), inline: true },
        { name: "Min interval", value: `${ctx.queue.minIntervalMs}ms`, inline: true }
      )
      .setTimestamp(new Date());

    return ctx.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
