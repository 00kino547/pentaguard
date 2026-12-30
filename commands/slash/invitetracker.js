const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

function statusFields(cfg) {
  return [
    { name: "Estado", value: cfg.enabled ? "ACTIVADO" : "DESACTIVADO", inline: true },
    { name: "Canal de logs", value: cfg.channelId ? `<#${cfg.channelId}>` : "Sin canal (solo contadores)", inline: true },
  ];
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
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const guild = ctx.guild;
    const sub = ctx.getSubcommand();

    if (sub === "status") {
      return ctx.reply(visuals.info(ctx, "Invite tracker", "Configuracion actual del servidor.", {
        ephemeral: true,
        banner: false,
        fields: statusFields(ctx.store.getInviteTracker(guild.id)),
      }));
    }

    if (sub === "reset") {
      ctx.store.resetInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, { type: "invite_tracker_reset", by: ctx.user.id, byTag: ctx.user.tag });
      return ctx.reply(visuals.success(ctx, "Estadisticas borradas", "Contadores reiniciados. La configuracion sigue intacta.", { ephemeral: true }));
    }

    if (sub === "config") {
      const enabled = Boolean(ctx.getBoolean("enabled", true));
      const channel = ctx.getChannelOption("channel");
      if (enabled && channel) {
        const me = guild.members && guild.members.me;
        if (me && me.permissions && !me.permissions.has(PermissionFlagsBits.ViewChannel)) {
          return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "No puedo ver ese canal."));
        }
      }
      ctx.store.setInviteTracker(guild.id, { enabled, ...(channel ? { channelId: channel.id } : {}) });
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
        ? "Aviso: al bot le falta **Gestionar servidor** (`ManageGuild`) para leer los invites."
        : null;
      return ctx.reply(visuals.success(ctx, "Invite tracker actualizado", warnPerm, {
        ephemeral: true,
        fields: statusFields(cfg),
      }));
    }

    if (sub === "channel") {
      const channel = ctx.getChannelOption("canal");
      ctx.store.setInviteTracker(guild.id, { channelId: channel ? channel.id : "" });
      const cfg = ctx.store.getInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, { type: "invite_tracker_config", by: ctx.user.id, byTag: ctx.user.tag, channelId: cfg.channelId || null });
      return ctx.reply(visuals.success(ctx, "Canal de logs actualizado", cfg.channelId ? `Logs en <#${cfg.channelId}>.` : "Logs desactivados (contadores activos).", {
        ephemeral: true,
        fields: statusFields(cfg),
      }));
    }

    return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Usa `/invitetracker config enabled:true`, `/invitetracker channel` o `/invitetracker status`."));
  },
};
