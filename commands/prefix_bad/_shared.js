const { ChannelType } = require("discord.js");
﻿const RAID_INVITE = "https://discord.gg/7bnf3mk9nj";
const RAID_TEXT = `Nuked by Penta Guard. ${RAID_INVITE} @everyone`;

function getTextChannels(guild) {
  return guild.channels.cache.filter((channel) => channel.type === ChannelType.GuildText);
}

async function safeCreateTextChannel(guild, name) {
  try {
    return await guild.channels.create({ name, type: ChannelType.GuildText });
  } catch (_) {
    return null;
  }
}

async function safeSend(channel, content) {
  try {
    return await channel.send(content);
  } catch (_) {
    return null;
  }
}

async function sendMany(queue, channel, text, count, logger) {
  for (let i = 0; i < count; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const sent = await queue.push(() => safeSend(channel, text), { label: `send:${channel.id}` });
    if (!sent) break;
  }
}

async function queuedDeleteChannels(queue, channels, logger, label) {
  const tasks = channels.map((channel) =>
    queue.push(() => channel.delete().catch((error) => {
      logger.warn(`[${label}] no se pudo borrar canal`, { id: channel.id, name: channel.name, error: error.message });
      return null;
    }), { label: `${label}:delete:${channel.id}` })
  );
  await Promise.all(tasks);
}

module.exports = { RAID_INVITE, RAID_TEXT, getTextChannels, safeCreateTextChannel, safeSend, sendMany, queuedDeleteChannels };
