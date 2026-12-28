const { PermissionFlagsBits } = require("discord.js");

function usage(prefix) {
  return [
    `Uso: \`${prefix}invitetracker <on|off|channel|status|reset>\``,
    `- \`on [#canal]\`: activa el tracker (y opcionalmente fija canal de logs).`,
    `- \`off\`: desactiva el tracker.`,
    `- \`channel <#canal|ID>\`: fija canal de logs. \`channel off\` lo quita.`,
    `- \`status\`: muestra configuración actual.`,
    `- \`reset\`: borra contadores y registros de quién invitó a quién.`,
  ].join("\n");
}

async function resolveChannel(ctx, arg) {
  if (!arg) return { error: "Indica un canal: `#canal` o su ID." };
  const str = String(arg).trim();
  const mentioned = ctx.message && ctx.message.mentions && ctx.message.mentions.channels
    ? ctx.message.mentions.channels.first()
    : null;
  if (mentioned) return { channel: mentioned };
  const match = str.match(/^<#(\d{17,20})>$/);
  const id = match ? match[1] : /^\d{17,20}$/.test(str) ? str : null;
  if (!id) return { error: "Canal inválido. Menciona `#canal` o pasa un ID de canal válido." };
  const channel = ctx.guild.channels.cache.get(id) || null;
  if (!channel) return { error: "No encuentro ese canal en este servidor." };
  return { channel };
}

module.exports = {
  name: "invitetracker",
  aliases: ["invitecfg"],
  description: "Configura el invite tracker del servidor (on/off/channel/status/reset).",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    const guild = ctx.guild;
    const prefix = (ctx.config && ctx.config.prefixSafe) || "!";
    const sub = ctx.args && ctx.args[0] ? String(ctx.args[0]).toLowerCase() : "status";

    if (!["on", "enable", "off", "disable", "channel", "canal", "status", "reset"].includes(sub)) {
      return ctx.reply(usage(prefix));
    }

    if (sub === "status") {
      const cfg = ctx.store.getInviteTracker(guild.id);
      const leaderboard = ctx.store.getInviteLeaderboard(guild.id, 50);
      const channelText = cfg.channelId ? `<#${cfg.channelId}>` : "No configurado (solo contadores)";
      return ctx.reply(
        [
          `**Invite tracker:** ${cfg.enabled ? "activado" : "desactivado"}`,
          `Canal de logs: ${channelText}`,
          `Usuarios con invitaciones registradas: ${leaderboard.length}${leaderboard.length === 50 ? "+" : ""}`,
          "",
          usage(prefix),
        ].join("\n")
      );
    }

    if (sub === "reset") {
      ctx.store.resetInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_reset",
        by: ctx.user.id,
        byTag: ctx.user.tag,
      });
      return ctx.reply("Estadísticas de invite tracker borradas. La configuración se mantiene.");
    }

    if (sub === "off" || sub === "disable") {
      ctx.store.setInviteTracker(guild.id, { enabled: false });
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_config",
        by: ctx.user.id,
        byTag: ctx.user.tag,
        enabled: false,
      });
      return ctx.reply("Invite tracker desactivado en este servidor.");
    }

    if (sub === "on" || sub === "enable") {
      const channelArg = ctx.args[1];
      let channelId;
      if (channelArg) {
        const resolved = await resolveChannel(ctx, channelArg);
        if (resolved.error) return ctx.reply(resolved.error);
        channelId = resolved.channel.id;
      }

      const cfg = ctx.store.setInviteTracker(guild.id, {
        enabled: true,
        ...(channelId !== undefined ? { channelId } : {}),
      });
      if (ctx.inviteTracker && typeof ctx.inviteTracker.syncGuild === "function") {
        ctx.inviteTracker.syncGuild(guild).catch(() => null);
      }
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_config",
        by: ctx.user.id,
        byTag: ctx.user.tag,
        enabled: true,
        channelId: cfg.channelId || null,
      });
      const warnPerm = guild.members && guild.members.me && guild.members.me.permissions
        && !guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild)
        ? "\nAviso: al bot le falta el permiso **Gestionar servidor** (`ManageGuild`), necesario para leer invites y detectar códigos."
        : "";
      const channelInfo = cfg.channelId
        ? `<#${cfg.channelId}>`
        : `sin canal (usa \`${prefix}invitetracker channel #canal\` para fijarlo)`;
      return ctx.reply(`Invite tracker activado. Canal de logs: ${channelInfo}.${warnPerm}`);
    }

    // channel
    const channelArg = ctx.args[1];
    if (!channelArg) return ctx.reply(`Falta el canal. Ejemplo: \`${prefix}invitetracker channel #invites\` (o \`channel off\`).`);
    if (String(channelArg).toLowerCase() === "off" || String(channelArg).toLowerCase() === "none") {
      ctx.store.setInviteTracker(guild.id, { channelId: "" });
      ctx.store.addAudit(guild.id, {
        type: "invite_tracker_config",
        by: ctx.user.id,
        byTag: ctx.user.tag,
        channelId: null,
      });
      return ctx.reply("Canal de logs del invite tracker eliminado. El tracker seguirá contando en segundo plano si está activado.");
    }
    const resolved = await resolveChannel(ctx, channelArg);
    if (resolved.error) return ctx.reply(resolved.error);
    const channel = resolved.channel;
    if (typeof channel.isTextBased === "function" && !channel.isTextBased()) {
      return ctx.reply("Ese canal no admite mensajes de texto.");
    }
    ctx.store.setInviteTracker(guild.id, { channelId: channel.id });
    ctx.store.addAudit(guild.id, {
      type: "invite_tracker_config",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      channelId: channel.id,
    });
    return ctx.reply(`Canal de logs del invite tracker configurado en <#${channel.id}>.`);
  },
};
