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
  if (typeof ctx.defer !== "function") return null;
  try {
    return await ctx.defer({ flags: MessageFlags.Ephemeral });
  } catch (_) {
    return null;
  }
}

async function finish(ctx, content) {
  try {
    if (content) {
      return await ctx.reply(ackPayload(ctx, "Comando interno", content));
    }
    return await ctx.silentFinish();
  } catch (_) {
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
  finish,
  safeCreateTextChannel,
  deleteChannels,
  sendMany,
  spamChannels,
};
