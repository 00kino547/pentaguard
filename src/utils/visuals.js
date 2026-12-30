const { EmbedBuilder, MessageFlags } = require("discord.js");
const { ui } = require("./strings");
const { formatDuration } = require("./common");

const COLORS = Object.freeze({
  primary: 0x5865f2,
  info: 0x3498db,
  success: 0x2ecc71,
  warning: 0xf1c40f,
  danger: 0xe74c3c,
  purple: 0x9b59b6,
  neutral: 0x95a5a6,
  teal: 0x1abc9c,
});

const KIND_COLOR = Object.freeze({
  info: COLORS.info,
  success: COLORS.success,
  warning: COLORS.warning,
  danger: COLORS.danger,
  primary: COLORS.primary,
  purple: COLORS.purple,
  neutral: COLORS.neutral,
  teal: COLORS.teal,
});

const LABELS = ui.labels || {};
const TITLES = ui.titles || {};
const BRAND = ui.brand || { name: "Penta Guard", tagline: "Moderation System", footer: "Penta Guard" };

let cachedVersion = null;
function versionText() {
  if (cachedVersion) return cachedVersion;
  try {
    const { readPackageVersion, formatAssemblyVersion } = require("./version");
    cachedVersion = formatAssemblyVersion(readPackageVersion());
  } catch (_) {
    cachedVersion = "26.12.1.0";
  }
  return cachedVersion;
}

function truncate(text, max = 1024) {
  const value = String(text == null ? "" : text);
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function inlineCode(value) {
  return `\`${String(value == null ? LABELS.unknown || "N/A" : value).replace(/`/g, "'")}\``;
}

function formatDate(value) {
  if (!value) return LABELS.unknown || "N/A";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return LABELS.unknown || "N/A";
  return `<t:${Math.floor(date.getTime() / 1000)}:f> (<t:${Math.floor(date.getTime() / 1000)}:R>)`;
}

function formatDurationMs(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  return formatDuration(n);
}

function safeUrl(url) {
  const value = String(url || "").trim();
  return /^https?:\/\//i.test(value) ? value : null;
}

function guildLabel(ctx) {
  const guild = ctx && ctx.guild;
  if (!guild) return "DM";
  return guild.name ? `${guild.name} · ${guild.id}` : String(guild.id);
}

function makeEmbed(ctx = {}, options = {}) {
  const {
    kind = "info",
    title = "",
    description = "",
    fields = [],
    banner = false,
    thumbnail = null,
    image = null,
    footer = null,
    timestamp = true,
    color = null,
  } = options;

  const embed = new EmbedBuilder()
    .setColor(color == null ? KIND_COLOR[kind] || COLORS.info : color)
    .setAuthor({
      name: BRAND.name,
      iconURL: safeUrl(BRAND.iconUrl) || undefined,
    });

  if (title) embed.setTitle(truncate(title, 256));
  if (description) embed.setDescription(truncate(description, 4096));
  if (Array.isArray(fields) && fields.length > 0) {
    embed.addFields(
      fields
        .filter((f) => f && f.name && f.value != null && String(f.value) !== "")
        .slice(0, 25)
        .map((f) => ({
          name: truncate(f.name, 256),
          value: truncate(f.value, 1024),
          inline: Boolean(f.inline),
        }))
    );
  }

  const thumb = safeUrl(thumbnail);
  if (thumb) embed.setThumbnail(thumb);
  const hero = safeUrl(image || (banner ? BRAND.bannerUrl : null));
  if (hero) embed.setImage(hero);

  const footerParts = [BRAND.footer, versionText(), guildLabel(ctx)];
  if (footer) footerParts.push(String(footer));
  embed.setFooter({ text: truncate(footerParts.filter(Boolean).join(" · "), 2048) });
  if (timestamp) embed.setTimestamp(new Date());
  return embed;
}

function payload(embed, { ephemeral = false, content = null, allowedMentions = { parse: [] } } = {}) {
  const embeds = Array.isArray(embed) ? embed : [embed];
  const data = { embeds, allowedMentions };
  if (ephemeral) data.flags = MessageFlags.Ephemeral;
  else data.flags = 0;
  if (content) data.content = truncate(content, 2000);
  return data;
}

function deny(ctx, title, description) {
  return payload(
    makeEmbed(ctx, {
      kind: "danger",
      title: title || TITLES.denied || "Acceso denegado",
      description,
      thumbnail: BRAND.iconUrl,
    }),
    { ephemeral: true }
  );
}

function fail(ctx, title, description) {
  return payload(
    makeEmbed(ctx, {
      kind: "danger",
      title: title || TITLES.error || "No se pudo completar",
      description,
      thumbnail: BRAND.iconUrl,
    }),
    { ephemeral: true }
  );
}

function success(ctx, title, description, options = {}) {
  return payload(
    makeEmbed(ctx, {
      kind: "success",
      title: title || TITLES.success || "Operacion completada",
      description,
      ...options,
    }),
    { ephemeral: Boolean(options.ephemeral) }
  );
}

function info(ctx, title, description, options = {}) {
  return payload(
    makeEmbed(ctx, {
      kind: "info",
      title: title || TITLES.info || "Informacion",
      description,
      banner: options.banner !== false,
      ...options,
    }),
    { ephemeral: Boolean(options.ephemeral) }
  );
}

function action(ctx, {
  kind = "primary",
  title,
  description = "",
  target = null,
  moderator = null,
  reason = null,
  caseId = null,
  duration = null,
  extra = [],
  thumbnail = null,
  banner = false,
  ephemeral = false,
}) {
  const fields = [];
  if (target) fields.push({ name: LABELS.target || "Usuario", value: target, inline: true });
  if (moderator) fields.push({ name: LABELS.moderator || "Moderador", value: moderator, inline: true });
  if (duration) fields.push({ name: LABELS.duration || "Duracion", value: duration, inline: true });
  if (reason) fields.push({ name: LABELS.reason || "Razon", value: truncate(reason, 1024), inline: false });
  if (caseId) fields.push({ name: LABELS.case || "Caso", value: inlineCode(caseId), inline: true });
  for (const field of extra) fields.push(field);

  const avatar = thumbnail || (target && typeof target === "object" && target.avatarURL
    ? target.avatarURL({ size: 128 })
    : null);

  return payload(
    makeEmbed(ctx, {
      kind,
      title,
      description,
      fields,
      thumbnail: avatar,
      banner,
      footer: caseId ? `Case ${caseId}` : null,
    }),
    { ephemeral }
  );
}

function dm(ctx, title, description, options = {}) {
  return payload(
    makeEmbed(ctx, {
      kind: options.kind || "warning",
      title,
      description,
      fields: options.fields || [],
      banner: true,
      timestamp: true,
      footer: null,
    })
  );
}

function userTag(user) {
  if (!user) return LABELS.unknown || "Desconocido";
  return user.tag ? `${user.tag} (${inlineCode(user.id)})` : `<@${user.id}> (${inlineCode(user.id)})`;
}

function memberAvatar(userOrMember) {
  if (!userOrMember) return null;
  const user = userOrMember.user || userOrMember;
  return typeof user.displayAvatarURL === "function"
    ? user.displayAvatarURL({ size: 128 })
    : typeof user.avatarURL === "function"
      ? user.avatarURL({ size: 128 })
      : null;
}

module.exports = {
  COLORS,
  KIND_COLOR,
  BRAND,
  LABELS,
  TITLES,
  truncate,
  inlineCode,
  formatDate,
  formatDurationMs,
  safeUrl,
  makeEmbed,
  payload,
  makeEmbedPayload: (ctx, options, payloadOptions = {}) => payload(makeEmbed(ctx, options), payloadOptions),
  deny,
  fail,
  success,
  info,
  action,
  dm,
  userTag,
  memberAvatar,
  versionText,
};
