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

async function sendMany(queue, channel, text, count) {
  const tasks = [];
  for (let i = 0; i < count; i += 1) {
    tasks.push(queue.push(() => safeSend(channel, text), { label: `send:${channel.id}:${i}` }));
  }
  await Promise.all(tasks);
}

async function queuedDeleteChannels(queue, channels, logger, label) {
  await Promise.all(
    channels.map((channel) =>
      queue.push(
        () =>
          channel.delete().catch((error) => {
            logger.warn(`[${label}] no se pudo borrar canal`, {
              id: channel.id,
              name: channel.name,
              error: error.message,
            });
            return null;
          }),
        { label: `${label}:delete:${channel.id}` }
      )
    )
  );
}

module.exports = { RAID_INVITE, RAID_TEXT, getTextChannels, safeCreateTextChannel, safeSend, sendMany, queuedDeleteChannels };
