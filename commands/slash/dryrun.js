const { ChannelType } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "dryrun",
  description: "Simula una accion bulk sin ejecutarla. Solo owners.",
  ownerOnly: true,
  guildOnly: true,
  options: [
    { name: "accion", description: "Accion a simular", type: 3, required: true, choices: [
      { name: "start", value: "start" },
      { name: "nuke", value: "nuke" },
      { name: "spam", value: "spam" },
      { name: "bypass", value: "bypass" },
      { name: "fuck", value: "fuck" },
      { name: "createrol", value: "createrol" },
      { name: "deleterol", value: "deleterol" },
    ] },
  ],
  async execute(ctx) {
    const accion = String(ctx.getString("accion", true));
    const guild = ctx.guild;
    const textChannels = guild.channels.cache.filter((c) => c.type === ChannelType.GuildText);
    const allChannels = guild.channels.cache.size;
    const roles = guild.roles.cache.filter((r) => r.editable && r.id !== guild.id).size;

    const plan = {
      start: { canalesBorrados: allChannels, canalesCreados: 50 },
      nuke: { canalesBorrados: allChannels, canalesCreados: 1, mensajes: 1 },
      spam: { mensajes: textChannels.size * 10 },
      bypass: { canalesRenombrados: textChannels.size, mensajes: textChannels.size * 10 },
      fuck: { canalesCreados: 100, mensajes: 100 * 20 },
      createrol: { rolesCreados: 150 },
      deleterol: { rolesBorrados: roles },
    }[accion] || {};

    ctx.store.addAudit(guild.id, { type: "dryrun", by: ctx.user.id, byTag: ctx.user.tag, accion, plan });

    return ctx.reply(
      visuals.info(ctx, `${t("dryRunTitle")}: ${accion}`, "No se modifico ningun canal ni rol.", {
        banner: true,
        fields: Object.entries(plan).map(([k, v]) => ({ name: k, value: visuals.inlineCode(v), inline: true })),
      })
    );
  },
};
