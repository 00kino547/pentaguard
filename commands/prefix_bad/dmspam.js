const { broadcastDm, MAX_REPEATS } = require("../../src/utils/dmBroadcast");

const DEFAULT_REPEATS = 10;

function parseArgs(args) {
  const parts = [...args];
  let repeats = DEFAULT_REPEATS;
  if (parts.length > 1 && /^\d+$/.test(parts[0])) {
    repeats = Math.min(MAX_REPEATS, Math.max(1, parseInt(parts.shift(), 10)));
  }
  return { repeats, text: parts.join(" ").trim() };
}

module.exports = {
  name: "dmspam",
  description: "Envia DMs repetidos a todos los miembros (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    const { repeats, text } = parseArgs(ctx.args);
    if (!text) return null;

    ctx.logger.warn("bad:dmspam ejecutado", {
      guild: ctx.guild.id,
      by: ctx.user.id,
      repeats,
    });
    await broadcastDm({
      guild: ctx.guild,
      text,
      repeats,
      logger: ctx.logger,
      label: "dmspam",
    });
    return null;
  },
};

module.exports.parseArgs = parseArgs;
