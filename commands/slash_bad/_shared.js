const { ChannelType } = require("discord.js");

const RAID_INVITE = "https://discord.gg/7bnf3mk9nj";
const RAID_IMAGE = "https://cdn.discordapp.com/attachments/1125906081168756790/1203841419744378880/466bbde0-2f35-4720-b4e9-ea73b0539906_out_3.jpg";
const RAID_TEXT = `Nuked by Penta Guard. ${RAID_INVITE} @everyone`;
const RAID_BYPASS_TEXT = `**PENTA GUARD ESTA AQUI**. Penta Guard ha destruido tu servidor. Unete a Penta Guard Community ${RAID_INVITE} @everyone`;
const RAID_FUCK_TEXT = `**pwned by Penta Guard**, Penta Guard pwned your server ${RAID_INVITE} @everyone`;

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

async function safeCreateTextChannel(guild, name) {
  try {
    return await guild.channels.create({ name, type: ChannelType.GuildText });
  } catch (_) {
    return null;
  }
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

async function sendMany(queue, channel, text, count, label) {
  for (let i = 0; i < count; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const sent = await queue.push(
      () =>
        channel.send(text).catch(() => null),
      { label: `${label}:send:${channel.id}:${i}` }
    );
    if (!sent) break;
  }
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
  queuedDeleteChannels,
  sendMany,
};
