const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "modlog",
  description: "Configura el canal de modlog (independiente del audit).",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "config", description: "Establece o quita el canal de modlog", type: 1, options: [
      { name: "canal", description: "Canal de texto (vacio para desactivar)", type: 7, required: false, channel_types: [ChannelType.GuildText] },
    ] },
    { name: "status", description: "Muestra la configuracion actual", type: 1 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const sub = ctx.getSubcommand();
    const current = ctx.store.getModlogChannel(ctx.guild.id) || (ctx.config.moderation && ctx.config.moderation.modlogChannelId) || null;

    if (sub === "status") {
      return ctx.reply(
        visuals.info(ctx, "Canal de modlog", current ? `Los casos se publican en <#${current}>.` : "Sin canal de modlog configurado.", {
          ephemeral: true,
          banner: false,
          fields: [{ name: "Canal", value: current ? `<#${current}>` : visuals.LABELS.none, inline: true }],
        })
      );
    }

    if (sub === "config") {
      const channel = ctx.getChannelOption("canal", false);
      if (channel && channel.type !== ChannelType.GuildText) {
        return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "El canal debe ser de texto."));
      }
      const id = ctx.store.setModlogChannel(ctx.guild.id, channel ? channel.id : "");
      ctx.store.addAudit(ctx.guild.id, { type: "modlog_config", by: ctx.user.id, byTag: ctx.user.tag, channelId: id || null });
      return ctx.reply(
        visuals.success(ctx, "Modlog actualizado", id ? `Los casos se publicaran en <#${id}>.` : "Modlog desactivado.", {
          ephemeral: true,
          fields: [{ name: "Canal", value: id ? `<#${id}>` : "Desactivado", inline: true }],
        })
      );
    }
    return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Usa `/modlog config` o `/modlog status`."));
  },
};
