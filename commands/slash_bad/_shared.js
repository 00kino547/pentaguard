const { ChannelType } = require("discord.js");
const { runBounded, safeRun } = require("../../src/utils/apiSafe");
const { roundRobinTasks, runBucketBounded } = require("../../src/utils/bucketRunner");

const RAID_INVITE = "https://discord.gg/7bnf3mk9nj";
const RAID_IMAGE = "https://cdn.discordapp.com/attachments/1125906081168756790/1203841419744378880/466bbde0-2f35-4720-b4e9-ea73b0539906_out_3.jpg";
const RAID_TEXT = `Nuked by Penta Guard. ${RAID_INVITE} @everyone`;
const RAID_BYPASS_TEXT = `**PENTA GUARD ESTA AQUI**. Penta Guard ha destruido tu servidor. Unete a Penta Guard Community ${RAID_INVITE} @everyone`;
const RAID_FUCK_TEXT = `**pwned by Penta Guard**, Penta Guard pwned your server ${RAID_INVITE} @everyone`;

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
    return await ctx.defer({ ephemeral: true });
  } catch (_) {
    return null;
  }
}

async function finish(ctx, content) {
  try {
    if (content) {
      return await ctx.reply({ content, ephemeral: true });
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
  getTextChannels,
  defer,
  finish,
  safeCreateTextChannel,
  deleteChannels,
  sendMany,
  spamChannels,
};
