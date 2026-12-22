const config = require("./config");
const { t } = require("./i18n");

let PermissionFlagsBits = null;
try {
  ({ PermissionFlagsBits } = require("discord.js"));
} catch (_) {
  // Permite correr tests/utilidades sin discord.js instalado.
  PermissionFlagsBits = {};
}

const PERM_MAP = {
  MANAGE_MESSAGES: PermissionFlagsBits.ManageMessages || "ManageMessages",
  KICK_MEMBERS: PermissionFlagsBits.KickMembers || "KickMembers",
  BAN_MEMBERS: PermissionFlagsBits.BanMembers || "BanMembers",
  MANAGE_CHANNELS: PermissionFlagsBits.ManageChannels || "ManageChannels",
  MANAGE_ROLES: PermissionFlagsBits.ManageRoles || "ManageRoles",
  MANAGE_NICKNAMES: PermissionFlagsBits.ManageNicknames || "ManageNicknames",
  MANAGE_GUILD: PermissionFlagsBits.ManageGuild || "ManageGuild",
  ADMINISTRATOR: PermissionFlagsBits.Administrator || "Administrator",
  SEND_MESSAGES: PermissionFlagsBits.SendMessages || "SendMessages",
  VIEW_CHANNEL: PermissionFlagsBits.ViewChannel || "ViewChannel",
  READ_MESSAGE_HISTORY: PermissionFlagsBits.ReadMessageHistory || "ReadMessageHistory",
};

function isOwner(userId) {
  return config.ownerSet.has(String(userId));
}

function hasGuild(messageOrInteraction) {
  return Boolean(messageOrInteraction.guild);
}

function resolvePerm(perm) {
  if (!perm) return null;
  if (PERM_MAP[perm]) return PERM_MAP[perm];
  return perm;
}

function memberHasPerm(member, perm) {
  try {
    const resolved = resolvePerm(perm);
    if (!member || !member.permissions || !resolved) return false;
    if (typeof member.permissions.has === "function") return member.permissions.has(resolved);
    return false;
  } catch (_) {
    return false;
  }
}

function canUseCommand(ctx, command) {
  if (command.ownerOnly && !isOwner(ctx.user.id)) {
    return { ok: false, reason: t("ownerOnly") };
  }
  if (command.guildOnly && !ctx.guild) {
    return { ok: false, reason: t("guildOnly") };
  }
  const isBad = command.category === "bad" || command.prefixType === "bad";
  if (!isBad && command.userPerms && command.userPerms.length > 0) {
    const missing = command.userPerms.filter((perm) => !memberHasPerm(ctx.member, perm));
    if (missing.length > 0 && !isOwner(ctx.user.id)) {
      return { ok: false, reason: t("needPerms", missing) };
    }
  }
  return { ok: true };
}

module.exports = {
  isOwner,
  hasGuild,
  memberHasPerm,
  canUseCommand,
  resolvePerm,
  PERM_MAP,
};
