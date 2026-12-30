const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

function usage(prefix) {
  return [
    `Uso: \`${prefix}invitetracker <on|off|channel|status|reset>\``,
    "- `on [#canal]`: activa el tracker",
    "- `off`: desactiva",
    "- `channel <#canal|ID|off>`: canal de logs",
    "- `status`: muestra configuracion",
    "- `reset`: borra contadores",
  ].join("\n");
}

async function resolveChannel(ctx, arg) {
  if (!arg) return { error: "Indica un canal: `#canal` o su ID." };
  const str = String(arg).trim();
  const mentioned = ctx.message && ctx.message.mentions && ctx.message.mentions.channels
    ? ctx.message.mentions.channels.first() : null;
  if (mentioned) return { channel: mentioned };
  const match = str.match(/^<#(\d{17,20})>$/);
  const id = match ? match[1] : /^\d{17,20}$/.test(str) ? str : null;
  if (!id) return { error: "Canal invalido." };
  const channel = ctx.guild.channels.cache.get(id) || null;
  if (!channel) return { error: "No encuentro ese canal en este servidor." };
  return { channel };
}

function statusFields(cfg) {
  return [
    { name: "Estado", value: cfg.enabled ? "ACTIVADO" : "DESACTIVADO", inline: true },
    { name: "Canal de logs", value: cfg.channelId ? `<#${cfg.channelId}>` : "Sin canal (solo contadores)", inline: true },
  ];
}

module.exports = {
  name: "invitetracker",
  aliases: ["invitecfg"],
  description: "Configura el invite tracker del servidor (on/off/channel/status/reset).",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const guild = ctx.guild;
    const prefix = (ctx.config && ctx.config.prefixSafe) || "!";
    const sub = ctx.args && ctx.args[0] ? String(ctx.args[0]).toLowerCase() : "status";

    if (!["on", "enable", "off", "disable", "channel", "canal", "status", "reset"].includes(sub)) {
      return ctx.reply(visuals.info(ctx, "Invite tracker", usage(prefix), { banner: false }));
    }

    if (sub === "status") {
      const cfg = ctx.store.getInviteTracker(guild.id);
      return ctx.reply(visuals.info(ctx, "Invite tracker", "Configuracion actual del servidor.", { banner: false, fields: statusFields(cfg) }));
    }

    if (sub === "reset") {
      ctx.store.resetInviteTracker(guild.id);
      ctx.store.addAudit(guild.id, { type: "invite_tracker_reset", by: ctx.user.id, byTag: ctx.user.tag });
      return ctx.reply(visuals.success(ctx, "Estadisticas borradas", "Contadores reiniciados. La configuracion sigue intacta."));
    }

    if (sub === "off" || sub === "disable") {
      ctx.store.setInviteTracker(guild.id, { enabled: false });
      ctx.store.addAudit(guild.id, { type: "invite_tracker_config", by: ctx.user.id, byTag: ctx.user.tag, enabled: false });
      return ctx.reply(visuals.success(ctx, "Invite tracker desactivado", "El tracker ya no registrara nuevas entradas.", { fields: statusFields(ctx.store.getInviteTracker(guild.id)) }));
    }

    if (sub === "on" || sub === "enable") {
      const channelArg = ctx.args[1];
      let channelId;
      if (channelArg) {
        const resolved = await resolveChannel(ctx, channelArg);
        if (resolved.error) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, resolved.error));
        channelId = resolved.channel.id;
      }
      const cfg = ctx.store.setInviteTracker(guild.id, { enabled: true, ...(channelId !== undefined ? { channelId } : {}) });
      if (ctx.inviteTracker && typeof ctx.inviteTracker.syncGuild === "function") ctx.inviteTracker.syncGuild(guild).catch(() => null);
      ctx.store.addAudit(guild.id, { type: "invite_tracker_config", by: ctx.user.id, byTag: ctx.user.tag, enabled: true, channelId: cfg.channelId || null });
      const warnPerm = guild.members && guild.members.me && guild.members.me.permissions
        && !guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild)
        ? "Aviso: al bot le falta **Gestionar servidor** (`ManageGuild`) para leer invites." : null;
      return ctx.reply(visuals.success(ctx, "Invite tracker activado", warnPerm, { fields: statusFields(cfg) }));
    }

    const channelArg = ctx.args[1];
    if (!channelArg) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, `Falta el canal. Ejemplo: \`${prefix}invitetracker channel #invites\``));
    if (String(channelArg).toLowerCase() === "off" || String(channelArg).toLowerCase() === "none") {
      ctx.store.setInviteTracker(guild.id, { channelId: "" });
      ctx.store.addAudit(guild.id, { type: "invite_tracker_config", by: ctx.user.id, byTag: ctx.user.tag, channelId: null });
      return ctx.reply(visuals.success(ctx, "Canal de logs eliminado", "El tracker seguira contando en segundo plano si esta activado.", { fields: statusFields(ctx.store.getInviteTracker(guild.id)) }));
    }
    const resolved = await resolveChannel(ctx, channelArg);
    if (resolved.error) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, resolved.error));
    const channel = resolved.channel;
    if (typeof channel.isTextBased === "function" && !channel.isTextBased()) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Ese canal no admite mensajes de texto."));
    }
    ctx.store.setInviteTracker(guild.id, { channelId: channel.id });
    ctx.store.addAudit(guild.id, { type: "invite_tracker_config", by: ctx.user.id, byTag: ctx.user.tag, channelId: channel.id });
    return ctx.reply(visuals.success(ctx, "Canal de logs configurado", `Logs en <#${channel.id}>.`, { fields: statusFields(ctx.store.getInviteTracker(guild.id)) }));
  },
};
