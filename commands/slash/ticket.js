const { safeRun } = require("../../src/utils/apiSafe");
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");

module.exports = {
  name: "ticket",
  description: "Crea un ticket privado.",
  guildOnly: true,
  async execute(ctx) {
    const guild = ctx.guild;
    const user = ctx.user;
    const everyone = guild.roles.everyone;
    const botId = ctx.client.user.id;

    const suffix = String(user.username || "user")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 16);

    const channel = await safeRun(() => guild.channels.create({
      name: `ticket-${suffix}`,
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
          ],
        },
        {
          id: botId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
          ],
        },
      ],
    }), { logger: ctx.logger, label: "slash:ticket:create" });
    if (!channel) return ctx.reply({ content: t("notFound"), flags: MessageFlags.Ephemeral });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_close:${channel.id}`)
        .setLabel("Cerrar ticket")
        .setStyle(ButtonStyle.Danger)
    );

    const embed = new EmbedBuilder()
      .setTitle("Ticket abierto")
      .setColor(0x2ecc71)
      .addFields(
        { name: "Usuario", value: `${user.tag} (${user.id})`, inline: false },
        { name: "Instrucciones", value: "Explica tu problema. Usa el botón para cerrar.", inline: false }
      )
      .setTimestamp(new Date());

    await safeRun(() => channel.send({ embeds: [embed], components: [row] }), { logger: ctx.logger, label: "slash:ticket:send" });

    const ticket = ctx.store.addTicket(guild.id, {
      channelId: channel.id,
      userId: user.id,
      ts: Date.now(),
      closed: false,
    });

    ctx.store.addAudit(guild.id, {
      type: "ticket_create",
      by: user.id,
      byTag: user.tag,
      channelId: channel.id,
      ticketId: ticket.id || null,
    });

    return ctx.reply({ content: t("ticketCreated", channel.id), flags: MessageFlags.Ephemeral });
  },
};
