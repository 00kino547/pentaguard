const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "setreportchannel",
  description: "Configura el canal donde llegan los reportes.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "canal", description: "Canal de texto", type: 7, required: true, channel_types: [ChannelType.GuildText] },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);

    const channel = ctx.getChannelOption("canal", true);
    if (!channel || channel.type !== ChannelType.GuildText) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Canal no encontrado."));
    }

    ctx.store.setReportChannel(ctx.guild.id, channel.id);
    ctx.store.addAudit(ctx.guild.id, {
      type: "set_report_channel",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      channelId: channel.id,
    });

    return ctx.reply(
      visuals.success(ctx, "Canal de reportes actualizado", `Los reportes se enviaran a <#${channel.id}>.`, {
        ephemeral: true,
        fields: [{ name: "Canal", value: `<#${channel.id}> (${visuals.inlineCode(channel.id)})`, inline: true }],
      })
    );
  },
};
