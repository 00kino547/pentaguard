const { ChannelType, MessageFlags } = require("discord.js");
const { runBounded, safeRun } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const { raid: strings, interpolate } = require("../../src/utils/strings");
const visuals = require("../../src/utils/visuals");

const RAID_INVITE = strings.invite;
const RAID_IMAGE = strings.image;
const RAID_TEXT = interpolate(strings.text, { invite: RAID_INVITE });
const RAID_BYPASS_TEXT = interpolate(strings.bypassText, { invite: RAID_INVITE });
const RAID_FUCK_TEXT = interpolate(strings.fuckText, { invite: RAID_INVITE });
const RAID_SILENT_FUCK_TEXT = interpolate(strings.silentFuckText, { invite: RAID_INVITE });

const BULK_CONCURRENCY = 8;
const BULK_GAP_MS = 20;
const MENTION_MENTIONS = { parse: ["everyone"], repliedUser: false };
const NO_MENTIONS = { parse: [], repliedUser: false };

function getTextChannels(guild) {
  return Array.from(
    guild.channels.cache.filter((channel) => channel.type === ChannelType.GuildText).values()
  );
}

function raidEmbed(text, options = {}) {
  return visuals.makeEmbed(options.ctx || null, {
    kind: "danger",
    title: options.title || visuals.TITLES.raid,
    description: text,
    banner: false,
    image: visuals.safeUrl(visuals.BRAND.bannerUrl) || visuals.safeUrl(RAID_IMAGE),
    thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
  });
}

function raidPayload(content, options = {}) {
  const mentions = options.mentions ? MENTION_MENTIONS : NO_MENTIONS;
  return {
    content: visuals.truncate(content, 2000),
    embeds: [raidEmbed(content, options)],
    flags: 0,
    allowedMentions: mentions,
  };
}

function ackPayload(ctx, title, description, options = {}) {
  const embed = visuals.makeEmbed(ctx, {
    kind: options.kind || "danger",
    title: title || visuals.TITLES.raid,
    description,
    banner: true,
    fields: options.fields || [],
  });
  return visuals.payload(embed, { ephemeral: true });
}

async function defer(ctx) {
  if (!ctx.startedAt) ctx.startedAt = Date.now();
  if (typeof ctx.defer !== "function") return null;
  try {
    return await ctx.defer({ flags: MessageFlags.Ephemeral });
  } catch (_) {
    return null;
  }
}

function hasField(fields, names) {
  const list = Array.isArray(fields) ? fields : [];
  const wanted = names.filter(Boolean).map((n) => String(n).toLowerCase());
  return list.some((f) => f && wanted.includes(String(f.name).toLowerCase()));
}

async function progress(ctx, title, description, fields = []) {
  if (!ctx.startedAt) ctx.startedAt = Date.now();
  try {
    const allFields = [...fields];
    if (!hasField(allFields, ["estado", visuals.LABELS.status])) {
      allFields.push({ name: visuals.LABELS.status || "Estado", value: "EN PROGRESO", inline: true });
    }
    if (ctx.commandName && !hasField(allFields, ["comando"])) {
      allFields.push({ name: "Comando", value: `\`/${ctx.commandName}\``, inline: true });
    }
    const embed = visuals.makeEmbed(ctx, {
      kind: "purple",
      title: title || visuals.TITLES.raid,
      description: description || "Ejecutando accion en segundo plano...",
      banner: true,
      thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
      fields: allFields,
    });
    return await ctx.reply({ embeds: [embed], flags: MessageFlags.Ephemeral, allowedMentions: NO_MENTIONS });
  } catch (_) {
    return null;
  }
}

async function finish(ctx, content, options = {}) {
  try {
    const text = content || "Completado.";
    const isFail = options.kind ? options.kind === "danger" : /fallo|sin canales|denegado|error|no se pudo|no hay /i.test(text);
    const fields = [...(options.fields || [])];
    if (!hasField(fields, ["estado", visuals.LABELS.status])) {
      fields.push({ name: visuals.LABELS.status || "Estado", value: isFail ? "FALLIDO / PARCIAL" : "COMPLETADO", inline: true });
    }
    if (ctx.commandName && !hasField(fields, ["comando"])) {
      fields.push({ name: "Comando", value: `\`/${ctx.commandName}\``, inline: true });
    }
    if (ctx.user && !hasField(fields, ["solicitante", "moderador", visuals.LABELS.moderator])) {
      fields.push({
        name: visuals.LABELS.moderator || "Solicitante",
        value: `<@${ctx.user.id}>`,
        inline: true,
      });
    }
    if (!hasField(fields, ["tiempo", "duracion"]) && ctx.startedAt) {
      fields.push({ name: "Tiempo", value: `${((Date.now() - ctx.startedAt) / 1000).toFixed(1)}s`, inline: true });
    }
    const embed = visuals.makeEmbed(ctx, {
      kind: options.kind || (isFail ? "danger" : "success"),
      title: options.title || (isFail ? "Operacion incompleta" : "Operacion completada"),
      description: text,
      banner: true,
      thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
      fields,
    });
    return await ctx.reply({
      embeds: [embed],
      flags: options.ephemeral ? MessageFlags.Ephemeral : 0,
      allowedMentions: NO_MENTIONS,
    });
  } catch (error) {
    if (ctx.logger && typeof ctx.logger.warn === "function") {
      ctx.logger.warn("slash_bad finish fallo", { error: error && error.message });
    }
    return null;
  }
}

async function safeCreateTextChannel(guild, name, logger = console, label = "create-channel") {
  return safeRun(() => guild.channels.create({ name, type: ChannelType.GuildText }), {
    logger,
    label,
  });
}

async function spamChannels(channels, text, perChannel, label, logger = console) {
  const tasks = roundRobinTasks(channels, perChannel);
  const payload = raidPayload(text);
  return runBucketBounded(tasks, ({ item }) => item.send(payload), {
    logger,
    label,
    concurrency: Math.min(Math.max(8, channels.length), 24),
    gapMs: 20,
    maxTotalMs: 180_000,
  });
}

async function deleteChannels(channels, logger, label) {
  return runBounded(channels, (channel) => channel.delete(), {
    logger,
    label: `${label}:delete`,
    concurrency: BULK_CONCURRENCY,
    gapMs: BULK_GAP_MS,
  });
}

async function sendMany(channel, text, count, label, logger = console) {
  return spamChannels([channel], text, count, `${label}:send:${channel.id}`, logger);
}

module.exports = {
  RAID_INVITE,
  RAID_IMAGE,
  RAID_TEXT,
  RAID_BYPASS_TEXT,
  RAID_FUCK_TEXT,
  RAID_SILENT_FUCK_TEXT,
  MENTION_MENTIONS,
  NO_MENTIONS,
  getTextChannels,
  raidEmbed,
  raidPayload,
  ackPayload,
  defer,
  progress,
  finish,
  safeCreateTextChannel,
  deleteChannels,
  sendMany,
  spamChannels,
};
