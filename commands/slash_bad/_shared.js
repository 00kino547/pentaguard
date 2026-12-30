const { ChannelType, MessageFlags } = require("discord.js");
const { runBounded, safeRun } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const { raid: strings, interpolate } = require("../../src/utils/strings");

const RAID_INVITE = strings.invite;
const RAID_IMAGE = strings.image;
const RAID_TEXT = interpolate(strings.text, { invite: RAID_INVITE });
const RAID_BYPASS_TEXT = interpolate(strings.bypassText, { invite: RAID_INVITE });
const RAID_FUCK_TEXT = interpolate(strings.fuckText, { invite: RAID_INVITE });
const RAID_SILENT_FUCK_TEXT = interpolate(strings.silentFuckText, { invite: RAID_INVITE });

const BULK_CONCURRENCY = 8;
const BULK_GAP_MS = 20;

function getTextChannels(guild) {
  return Array.from(
    guild.channels.cache.filter((channel) => channel.type === ChannelType.GuildText).values()
  );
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
      return await ctx.reply({ content, flags: MessageFlags.Ephemeral });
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
  return runBucketBounded(tasks, ({ item }) => item.send(text), {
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
  getTextChannels,
  defer,
  finish,
  safeCreateTextChannel,
  deleteChannels,
  sendMany,
  spamChannels,
};
