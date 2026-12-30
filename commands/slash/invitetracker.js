const { PermissionFlagsBits, MessageFlags } = require("discord.js");

function configStatusText(cfg) {
  return [
    `Estado: **${cfg.enabled ? "activado" : "desactivado"}**`,
    `Canal de logs: ${cfg.channelId ? `<#${cfg.channelId}>` : "sin canal (solo contadores)"}`,
  ].join("\n");
}

module.exports = {
  name: "invitetracker",
  description: "Configura el invite tracker del servidor.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    {
      name: "config",
      description: "Activa o desactiva el tracker (y opcionalmente el canal de logs).",
      type: 1,
      options: [
        { name: "enabled", description: "true para activar, false para desactivar", type: 5, required: true },
        { name: "channel", description: "Canal donde publicar entradas/salidas (opcional)", type: 7, required: false, channel_types: [0, 5] },
      ],
    },
    {
      name: "channel",
      description: "Establece o quita el canal de logs del invite tracker.",
      type: 1,
      options: [
        { name: "canal", description: "Canal de logs (deja vacío para quitar el canal)", type: 7, required: false, channel_types: [0, 5] },
      ],
    },
    { name: "status", description: "Muestra la configuración actual del invite tracker.", type: 1 },
    { name: "reset", description: "Borra estadísticas y registros de invitaciones (mantiene config).", type: 1 },
  ],
  async execute(ctx) {
    const guild = ctx.guild;
    const sub = ctx.getSubcommand();

    if (sub === "status") {
      const cfg = ctx.store.getInviteTracker(guild.id);
      return ctx.reply({ content: configStatusText(cfg), flags: MessageFlags.Ephemeral });
    }

    if (sub === "reset") {
      ctx.store.resetInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_reset",
        by: ctx.user.id,
        byTag: ctx.user.tag,
      });
      return ctx.reply({ content: "Estadísticas de invite tracker borradas. Configuración intacta.", flags: MessageFlags.Ephemeral });
    }

    if (sub === "config") {
      const enabled = Boolean(ctx.getBoolean("enabled", true));
      const channel = ctx.getChannelOption("channel");
      if (enabled && channel) {
        const me = guild.members && guild.members.me;
        if (me && me.permissions && !me.permissions.has(PermissionFlagsBits.ViewChannel)) {
          return ctx.reply({ content: "No puedo ver ese canal.", flags: MessageFlags.Ephemeral });
        }
      }
      ctx.store.setInviteTracker(guild.id, {
        enabled,
        ...(channel ? { channelId: channel.id } : {}),
      });
      if (enabled && ctx.inviteTracker && typeof ctx.inviteTracker.syncGuild === "function") {
        ctx.inviteTracker.syncGuild(guild).catch(() => null);
      }
      const cfg = ctx.store.getInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_config",
        by: ctx.user.id,
        byTag: ctx.user.tag,
        enabled: cfg.enabled,
        channelId: cfg.channelId || null,
      });
      const warnPerm = enabled && guild.members && guild.members.me && guild.members.me.permissions
        && !guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild)
        ? "\nAviso: al bot le falta **Gestionar servidor** (`ManageGuild`) para leer los invites y detectar códigos."
        : "";
      return ctx.reply({ content: configStatusText(cfg) + warnPerm, flags: MessageFlags.Ephemeral });
    }

    if (sub === "channel") {
      const channel = ctx.getChannelOption("canal");
      ctx.store.setInviteTracker(guild.id, { channelId: channel ? channel.id : "" });
      const cfg = ctx.store.getInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_config",
        by: ctx.user.id,
        byTag: ctx.user.tag,
        channelId: cfg.channelId || null,
      });
      return ctx.reply({
        content: cfg.channelId
          ? `Canal de logs configurado en <#${cfg.channelId}>.`
          : "Canal de logs eliminado (seguirá contando sin publicar logs).",
        flags: MessageFlags.Ephemeral,
      });
    }

    return ctx.reply({
      content: "Usa `/invitetracker config enabled:true`, `/invitetracker channel` o `/invitetracker status`.",
      flags: MessageFlags.Ephemeral,
    });
  },
};
