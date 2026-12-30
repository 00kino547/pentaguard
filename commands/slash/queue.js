const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "queue",
  description: "Muestra el estado de la cola de tareas.",
  async execute(ctx) {
    return ctx.reply(
      visuals.info(ctx, t("queueTitle"), "Tareas encoladas y parametros de ejecucion.", {
        banner: false,
        ephemeral: true,
        fields: [
          { name: "Items", value: visuals.inlineCode(ctx.queue.size()), inline: true },
          { name: "Concurrencia", value: visuals.inlineCode(ctx.queue.concurrency), inline: true },
          { name: "Intervalo minimo", value: `${ctx.queue.minIntervalMs}ms`, inline: true },
        ],
      })
    );
  },
};
