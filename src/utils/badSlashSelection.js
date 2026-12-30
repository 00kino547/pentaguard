const path = require("path");
const { Collection } = require("discord.js");
const { loadSlashCommands } = require("./commandLoader");

const USER_INSTALL_INTEGRATION = 1;

function isUserInstallCommand(command) {
  return Boolean(
    command &&
    Array.isArray(command.integrationTypes) &&
    command.integrationTypes.includes(USER_INSTALL_INTEGRATION)
  );
}

function isUserInstallDefinition(definition) {
  return Boolean(
    definition &&
    Array.isArray(definition.integration_types) &&
    definition.integration_types.includes(USER_INSTALL_INTEGRATION)
  );
}

function loadBadSlash({
  dir = path.join(process.cwd(), "commands", "slash_bad"),
  badSlashEnabled = false,
} = {}) {
  const all = loadSlashCommands(dir);
  if (badSlashEnabled) return all;

  // User-install message-only no necesita ENABLE_BAD_SLASH_COMMANDS:
  // no toca el guild, usa solo permisos del usuario que instala la app.
  const commands = new Collection(
    [...all.commands].filter(([, command]) => isUserInstallCommand(command))
  );
  const definitions = all.definitions.filter(isUserInstallDefinition);
  return { commands, definitions };
}

module.exports = {
  USER_INSTALL_INTEGRATION,
  isUserInstallCommand,
  isUserInstallDefinition,
  loadBadSlash,
};
