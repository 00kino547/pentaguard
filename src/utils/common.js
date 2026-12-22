function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours || parts.length) parts.push(`${hours}h`);
  if (minutes || parts.length) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(" ");
}

function pickMember(message, args) {
  if (message.mentions && message.mentions.members && message.mentions.members.first()) {
    return message.mentions.members.first();
  }
  const id = (args[0] || "").replace(/[<@!>]/g, "");
  if (!id || !message.guild) return null;
  return message.guild.members.cache.get(id) || null;
}

function pickRole(message, args) {
  if (message.mentions && message.mentions.roles && message.mentions.roles.first()) {
    return message.mentions.roles.first();
  }
  const id = (args[0] || "").replace(/[<@&>]/g, "");
  if (!id || !message.guild) return null;
  return message.guild.roles.cache.get(id) || message.guild.roles.cache.find((r) => r.name.toLowerCase() === (args.join(" ") || "").toLowerCase()) || null;
}

function parseChannel(message, arg) {
  if (message.mentions && message.mentions.channels && message.mentions.channels.first()) {
    return message.mentions.channels.first();
  }
  const id = (arg || "").replace(/[<#>]/g, "");
  if (!id || !message.guild) return null;
  return message.guild.channels.cache.get(id) || null;
}

async function safeReply(target, content) {
  try {
    if (target.reply) return await target.reply(content);
    if (target.channel && target.channel.send) return await target.channel.send(content);
  } catch (_) {
    return null;
  }
  return null;
}

module.exports = { formatDuration, pickMember, pickRole, parseChannel, safeReply };
