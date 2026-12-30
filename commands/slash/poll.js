const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "poll",
  description: "Crea una encuesta con 2 opciones.",
  guildOnly: true,
  options: [
    { name: "pregunta", description: "Pregunta", type: 3, required: true },
    { name: "opcion1", description: "Opcion 1", type: 3, required: true },
    { name: "opcion2", description: "Opcion 2", type: 3, required: true },
  ],
  async execute(ctx) {
    const pregunta = String(ctx.getString("pregunta", true)).slice(0, 200);
    const opcion1 = String(ctx.getString("opcion1", true)).slice(0, 80);
    const opcion2 = String(ctx.getString("opcion2", true)).slice(0, 80);
    const id = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const embed = visuals.makeEmbed(ctx, {
      kind: "purple",
      title: pregunta,
      description: "Vota usando los botones de abajo.",
      banner: true,
      fields: [
        { name: "1", value: opcion1, inline: false },
        { name: "2", value: opcion2, inline: false },
      ],
      footer: `ID: ${id}`,
    });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`poll_vote:${id}:0`).setLabel(opcion1).setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`poll_vote:${id}:1`).setLabel(opcion2).setStyle(ButtonStyle.Secondary)
    );

    const sent = await ctx.reply({ ...visuals.payload(embed), components: [row], fetchReply: true });

    ctx.store.addPoll(ctx.guild.id, {
      id,
      messageId: sent && sent.id ? sent.id : null,
      question: pregunta,
      options: [opcion1, opcion2],
      votes: {},
      closed: false,
      by: ctx.user.id,
      ts: Date.now(),
    });
    ctx.store.addAudit(ctx.guild.id, {
      type: "poll_create",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      pollId: id,
    });

    return ctx.reply(visuals.success(ctx, t("pollCreated", id), "La encuesta ya esta activa.", { ephemeral: true }));
  },
};
