const { ChannelType, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");

module.exports = {
  name: "setreportchannel",
  description: "Configura el canal donde llegan los reportes.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "canal", description: "Canal de texto", type: 7, required: true, channel_types: [ChannelType.GuildText] },
  ],
  async execute(ctx) {
    if (!ctx.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return ctx.reply({ content: t("needPerms", ["MANAGE_GUILD"]), flags: MessageFlags.Ephemeral });
    }

    const channel = ctx.getChannelOption("canal", true);
    if (!channel || channel.type !== ChannelType.GuildText) {
      return ctx.reply({ content: t("notFound"), flags: MessageFlags.Ephemeral });
    }

    ctx.store.setReportChannel(ctx.guild.id, channel.id);
    ctx.store.addAudit(ctx.guild.id, {
      type: "set_report_channel",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      channelId: channel.id,
    });

    return ctx.reply({ content: `Canal de reportes: <#${channel.id}>.`, flags: MessageFlags.Ephemeral });
  },
};
