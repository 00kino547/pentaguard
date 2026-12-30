const { AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const { safeRun } = require("../../src/utils/apiSafe");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

const DEFAULT_USER_LIMIT = 3;
const MAX_USER_LIMIT = 10;
const TRANSCRIPT_MAX = 100;

function isTicketChannel(channel, ticket) {
  return Boolean(channel && ticket && channel.id === ticket.channelId);
}

module.exports = {
  name: "ticket",
  description: "Abre y gestiona tickets privados (claim, add, remove, transcript, limit).",
  guildOnly: true,
  options: [
    { name: "accion", description: "Accion sobre tickets", type: 3, required: false, choices: [
      { name: "open", value: "open" },
      { name: "claim", value: "claim" },
      { name: "add", value: "add" },
      { name: "remove", value: "remove" },
      { name: "transcript", value: "transcript" },
      { name: "limit", value: "limit" },
    ] },
    { name: "usuario", description: "Usuario para add/remove", type: 6, required: false },
    { name: "limite", description: "Maximo de tickets abiertos por usuario (1-10)", type: 4, required: false, min_value: 1, max_value: MAX_USER_LIMIT },
  ],
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const guild = ctx.guild;
    const user = ctx.user;
    const accion = String(ctx.getString("accion", false) || "open");

    if (accion === "open") {
      const configuredLimit = Number(ctx.store.getAutomod(guild.id).ticketUserLimit) || DEFAULT_USER_LIMIT;
      const limit = Math.max(1, Math.min(MAX_USER_LIMIT, Number(ctx.getInteger("limite", false)) || configuredLimit));
      const openTickets = ctx.store.listTickets(guild.id, true).filter((entry) => entry.userId === user.id);
      if (openTickets.length >= limit) {
        return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, `Ya tienes **${openTickets.length}** tickets abiertos (limite ${limit}).`));
      }

      const suffix = String(user.username || "user")
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .slice(0, 16);
      const everyone = guild.roles.everyone;
      const botId = ctx.client.user.id;

      const channel = await safeRun(() => guild.channels.create({
        name: `ticket-${suffix}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
          { id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels] },
        ],
      }), { logger: ctx.logger, label: "slash:ticket:create" });
      if (!channel) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude crear el canal del ticket."));

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ticket_close:${channel.id}`).setLabel("Cerrar ticket").setStyle(ButtonStyle.Danger)
      );
      const embed = visuals.makeEmbed(ctx, {
        kind: "success",
        title: "Ticket abierto",
        description: "Explica tu problema. Usa el boton para cerrarlo.",
        banner: true,
        fields: [
          { name: "Usuario", value: visuals.userTag(user), inline: false },
          { name: "Instrucciones", value: "Un miembro del equipo de moderacion te atendera en breve.", inline: false },
        ],
      });
      await safeRun(() => channel.send({ ...visuals.payload(embed), components: [row] }), {
        logger: ctx.logger,
        label: "slash:ticket:send",
      });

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
      return ctx.reply(
        visuals.success(ctx, "Ticket creado", t("ticketCreated", channel.id), {
          ephemeral: true,
          fields: [{ name: "Canal", value: `<#${channel.id}>`, inline: true }],
        })
      );
    }

    const ticket = ctx.store.getTicket(guild.id, ctx.channel ? ctx.channel.id : "");
    if (!ticket || ticket.closed || !isTicketChannel(ctx.channel, ticket)) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Este comando debe usarse dentro de un ticket abierto."));
    }

    if (accion === "limit") {
      const limit = Math.max(1, Math.min(MAX_USER_LIMIT, Number(ctx.getInteger("limite", false)) || DEFAULT_USER_LIMIT));
      ctx.store.setAutomod(guild.id, { ticketUserLimit: limit });
      return ctx.reply(visuals.success(ctx, "Limite de tickets", `Limite por usuario: **${limit}**.`, { ephemeral: true }));
    }

    const permDenied = requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (permDenied) return ctx.reply(permDenied);

    if (accion === "claim") {
      const ok = await safeRun(
        () => ctx.channel.permissionOverwrites.edit(user.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        }, { reason: `Ticket reclamado por ${user.tag}` }),
        { logger: ctx.logger, label: "slash:ticket:claim" }
      );
      if (!ok) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude reclamar el ticket."));
      ctx.store.addAudit(guild.id, { type: "ticket_claim", by: user.id, byTag: user.tag, channelId: ctx.channel.id });
      return ctx.reply(
        visuals.action(ctx, { kind: "success", title: "Ticket reclamado", description: `<#${ctx.channel.id}> ahora esta a tu cargo.`, moderator: visuals.userTag(user) })
      );
    }

    if (accion === "add" || accion === "remove") {
      const target = ctx.getUserOption("usuario", false);
      if (!target) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Indica un usuario."));
      const allow = accion === "add";
      const ok = await safeRun(
        () => ctx.channel.permissionOverwrites.edit(target.id, allow
          ? { ViewChannel: true, SendMessages: true, ReadMessageHistory: true }
          : { ViewChannel: null, SendMessages: null, ReadMessageHistory: null },
        { reason: `Ticket ${accion} por ${user.tag}` }),
        { logger: ctx.logger, label: `slash:ticket:${accion}` }
      );
      if (!ok) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude actualizar los permisos del ticket."));
      ctx.store.addAudit(guild.id, { type: `ticket_${accion}`, by: user.id, byTag: user.tag, targetId: target.id, channelId: ctx.channel.id });
      return ctx.reply(visuals.action(ctx, {
        kind: allow ? "success" : "warning",
        title: allow ? "Usuario agregado al ticket" : "Usuario removido del ticket",
        target: visuals.userTag(target),
        moderator: visuals.userTag(user),
      }));
    }

    if (accion === "transcript") {
      const messages = await safeRun(
        () => ctx.channel.messages.fetch({ limit: TRANSCRIPT_MAX }),
        { logger: ctx.logger, label: "slash:ticket:transcript", timeoutMs: 10_000 }
      );
      if (!messages) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude leer el historial del ticket."));
      const lines = Array.from(messages.values())
        .reverse()
        .map((m) => `[${m.createdAt.toISOString()}] ${m.author.tag}: ${m.content || "[sin texto]"}`);
      const body = `Ticket: ${ctx.channel.id}\nServidor: ${guild.name} (${guild.id})\nGenerado: ${new Date().toISOString()}\n\n${lines.join("\n")}`;
      const attachment = new AttachmentBuilder(Buffer.from(body, "utf8"), { name: `ticket-${ctx.channel.id}.txt` });
      return ctx.reply({
        ...visuals.payload(
          visuals.makeEmbed(ctx, {
            kind: "info",
            title: "Transcript del ticket",
            description: `${messages.size} mensajes exportados de <#${ctx.channel.id}>.`,
            banner: false,
          }),
          { ephemeral: true }
        ),
        files: [attachment],
      });
    }

    return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Accion no reconocida."));
  },
};
