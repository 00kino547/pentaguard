const { ChannelType } = require("discord.js");
const { runBounded, safeRun } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");
const { raid: strings, interpolate } = require("../../src/utils/strings");
const { raidPayload } = require("../slash_bad/_shared");

const RAID_INVITE = strings.invite;
const RAID_TEXT = interpolate(strings.text, { invite: RAID_INVITE });

const BULK_CONCURRENCY = 8;
const BULK_GAP_MS = 20;

function getTextChannels(guild) {
  return Array.from(
    guild.channels.cache.filter((channel) => channel.type === ChannelType.GuildText).values()
  );
}

async function safeCreateTextChannel(guild, name, logger = console, label = "create-channel") {
  return safeRun(() => guild.channels.create({ name, type: ChannelType.GuildText }), {
    logger,
    label,
  });
}

async function safeSend(channel, content, logger = console, label = "send") {
  return safeRun(() => channel.send(content), { logger, label });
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

async function sendMany(channel, text, count, label, logger = console) {
  return spamChannels([channel], text, count, `${label}:send:${channel.id}`, logger);
}

async function deleteChannels(channels, logger, label) {
  return runBounded(channels, (channel) => channel.delete(), {
    logger,
    label: `${label}:delete`,
    concurrency: BULK_CONCURRENCY,
    gapMs: BULK_GAP_MS,
  });
}

module.exports = {
  RAID_INVITE,
  RAID_TEXT,
  raidPayload,
  getTextChannels,
  safeCreateTextChannel,
  safeSend,
  sendMany,
  spamChannels,
  deleteChannels,
};
