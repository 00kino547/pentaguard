function getGuildMode(guild, config) {
  const id = guild ? String(guild.id) : "";
  if (!id) return "full";
  if (config.onlySafeGuildSet && config.onlySafeGuildSet.has(id)) return "onlySafe";
  if (config.passiveGuildSet && config.passiveGuildSet.has(id)) return "passive";
  return "full";
}

function badCommandAllowed(guild, config, command, source) {
  const mode = getGuildMode(guild, config);
  if (mode === "onlySafe") return false;
  if (mode === "passive") {
    return source === "prefix" && Boolean(command) && String(command.name).toLowerCase() === "help";
  }
  return true;
}

module.exports = { getGuildMode, badCommandAllowed };
