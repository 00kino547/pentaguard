const fs = require("fs");
const path = require("path");
const { Collection } = require("discord.js");

function resolveDir(dir) {
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

function listJsFiles(dir) {
  const absDir = resolveDir(dir);
  if (!fs.existsSync(absDir)) return [];
  return fs
    .readdirSync(absDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => path.join(absDir, file));
}

function loadPrefixedCommands(dir, defaults = {}) {
  const commands = new Collection();
  let ui = {};
  try { ui = require("./strings").ui || {}; } catch (_) {}
  const descs = (ui.commandDescriptions && ui.commandDescriptions.prefix) || {};
  for (const file of listJsFiles(dir)) {
    delete require.cache[require.resolve(file)];
    const command = require(file);
    if (!command || !command.name || typeof command.execute !== "function") continue;
    command.category = command.category || defaults.category || "general";
    command.prefixType = command.prefixType || defaults.prefixType || "safe";
    if (descs[command.name]) command.description = descs[command.name];
    commands.set(command.name.toLowerCase(), command);
    if (Array.isArray(command.aliases)) {
      for (const alias of command.aliases) {
        commands.set(String(alias).toLowerCase(), command);
      }
    }
  }
  return commands;
}

function loadSlashCommands(dir) {
  const commands = new Collection();
  const definitions = [];
  let ui = {};
  try { ui = require("./strings").ui || {}; } catch (_) {}
  const descs = (ui.commandDescriptions && ui.commandDescriptions.slash) || {};
  for (const file of listJsFiles(dir)) {
    delete require.cache[require.resolve(file)];
    const command = require(file);
    if (!command || !command.name || !command.description || typeof command.execute !== "function") continue;
    if (descs[command.name]) command.description = descs[command.name];
    commands.set(command.name.toLowerCase(), command);
    const def = command.data
      ? (typeof command.data.toJSON === "function" ? command.data.toJSON() : command.data)
      : {
          name: command.name,
          description: command.description,
          options: command.options || [],
          dm_permission: command.dmPermission,
          integration_types: command.integrationTypes,
          contexts: command.contexts,
          nsfw: command.nsfw,
        };
    // Limpia undefined para API
    Object.keys(def).forEach((k) => def[k] === undefined && delete def[k]);
    definitions.push(def);
  }
  return { commands, definitions };
}

module.exports = { loadPrefixedCommands, loadSlashCommands };
