const { MessageFlags } = require("discord.js");
const { getGuildMode, badCommandAllowed } = require("./guildModes");
const { extractBadCommand } = require("./badPrefixParser");
const visuals = require("./visuals");

function logDebug(logger, message, meta) {
  if (!logger) return;
  const fn = logger.debug || logger.info || logger.warn || logger.log;
  if (typeof fn === "function") fn.call(logger, message, meta);
}

function createBadPrefixDispatcher({
  client = null,
  config,
  badCommands,
  blacklist,
  store,
  logger,
  buildMessageContext,
  handlePrefixCommand,
  safeDeleteMessage,
  safeRun,
} = {}) {
  async function handleBadPrefixMessage(message, raw) {
    const withoutPrefix = raw.slice(config.prefixBad.length).trim();
    const name = (withoutPrefix.split(/\s+/)[0] || "").toLowerCase();
    const command = badCommands.get(name);
    const mode = getGuildMode(message.guild, config);

    // Blacklist: bad command => expulsion directa sin importar nada.
    const ctxProbe = buildMessageContext(message, command || { name: name || "unknown" }, []);
    const bl = await blacklist.enforce({ ctx: ctxProbe, isBad: true, store });
    if (bl.blocked) {
      await safeDeleteMessage(message);
      const dmEmbed = visuals.makeEmbed(ctxProbe, {
        kind: "danger",
        title: visuals.TITLES.denied || "Acceso denegado",
        description: bl.message,
        banner: true,
        thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
      });
      await safeRun(() => message.author.send({ embeds: [dmEmbed] }), { logger, label: "blacklist:dm" });
      return false;
    }

    if (!command) {
      await safeDeleteMessage(message);
      logDebug(logger, "Comando ñ: ignorado", {
        cmd: name,
        userId: message.author.id,
        guild: message.guild ? message.guild.id : null,
        reason: "comando desconocido",
      });
      return false;
    }

    if (
      config.safeMode ||
      config.disableBadCommands ||
      !badCommandAllowed(message.guild, config, command, "prefix")
    ) {
      await safeDeleteMessage(message);
      logDebug(logger, "Comando ñ: ignorado", {
        cmd: name,
        userId: message.author.id,
        guild: message.guild ? message.guild.id : null,
        reason:
          mode === "onlySafe"
            ? "guild only-safe"
            : mode === "passive"
              ? "guild pasivo"
              : "modo seguro",
      });
      return false;
    }

    await handlePrefixCommand(message, raw, config.prefixBad, badCommands);
    return true;
  }

  async function runBadPrefixFromInteraction(interaction, text) {
    const source = String(text == null ? "" : text).trim();
    const parsed = extractBadCommand(source, config.prefixBad, badCommands.keys());
    if (!parsed || !interaction.guild) return false;

    // Mensaje sintetico: mismos permisos, blacklist, modos de guild, audit y ejecucion que ñ:<cmd>.
    const syntheticMessage = {
      id: interaction.id,
      client: interaction.client || client,
      guild: interaction.guild,
      channel: interaction.channel || null,
      author: interaction.user,
      member: interaction.member || null,
      content: parsed.raw,
      deletable: false,
      delete: async () => interaction.deleteReply().catch(() => null),
    };

    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => null);
      const handled = await handleBadPrefixMessage(syntheticMessage, parsed.raw);
      logDebug(logger, "Comando ñ: via /say", {
        cmd: parsed.name,
        userId: interaction.user.id,
        guild: interaction.guild.id,
        handled,
      });
      return handled;
    } finally {
      await interaction.deleteReply().catch(() => null);
    }
  }

  return { handleBadPrefixMessage, runBadPrefixFromInteraction };
}

module.exports = { createBadPrefixDispatcher };
