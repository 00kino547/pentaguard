require("dotenv").config();

const {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  Events,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
  Options,
} = require("discord.js");
const path = require("path");
const config = require("./src/utils/config");
const { createLogger } = require("./src/utils/logger");
const { TaskQueue } = require("./src/utils/queue");
const { loadPrefixedCommands, loadSlashCommands } = require("./src/utils/commandLoader");
const { loadBadSlash } = require("./src/utils/badSlashSelection");
const { createBadPrefixDispatcher } = require("./src/utils/badPrefixDispatch");
const { registerSlash } = require("./src/utils/registerSlash");
const { canUseCommand, isOwner } = require("./src/utils/guards");
const { getGuildMode, badCommandAllowed } = require("./src/utils/guildModes");
const { JsonStore } = require("./src/utils/store");
const { createCooldownManager, createRateLimiter } = require("./src/utils/limits");
const {
  fetchApplicationInfo,
  detectEnabledPrivilegedIntents,
  reportRequestedIntents,
  disabledIntentsFromRequested,
  formatAvailability,
} = require("./src/utils/intents");
const { ask, wantsContinue } = require("./src/utils/prompt");
const { t } = require("./src/utils/i18n");
const strings = require("./src/utils/strings");
const { startUpdateChecker } = require("./src/utils/updateChecker");
const { readPackageVersion, deviceDateComponents } = require("./src/utils/version");
const visuals = require("./src/utils/visuals");
const { getUser, getMember, safeRun, runBounded } = require("./src/utils/apiSafe");
const { handleRb3Guard } = require("./src/utils/rb3Guard");
const { createBlacklistManager } = require("./src/utils/blacklist");
const { startBlacklistEnforcer } = require("./src/utils/blacklistEnforcer");
const { createInviteTracker } = require("./src/utils/inviteTracker");
const { startPanel } = require("./web/panel");

const logger = createLogger({ level: config.logLevel, compact: config.logCompact });
const store = new JsonStore({ dir: config.dataDir, fileName: config.dbFile });
const cooldowns = createCooldownManager(store);
const rateLimiter = createRateLimiter(store, config.userRateLimit);
const blacklist = createBlacklistManager({ config, logger });
const inviteTracker = createInviteTracker({ store, logger });
// discord.js REST ya gestiona buckets/429; no metemos freno global artificial.
const queue = new TaskQueue({ concurrency: 0, logger });

const REQUESTED_INTENTS = [
  "Guilds",
  "GuildMessages",
  "MessageContent",
  "GuildMembers",
  "GuildInvites",
  "DirectMessages",
];

const GATEWAY_INTENT_BITS = {
  Guilds: GatewayIntentBits.Guilds,
  GuildMembers: GatewayIntentBits.GuildMembers,
  GuildModeration: GatewayIntentBits.GuildModeration,
  GuildEmojisAndStickers: GatewayIntentBits.GuildEmojisAndStickers,
  GuildIntegrations: GatewayIntentBits.GuildIntegrations,
  GuildWebhooks: GatewayIntentBits.GuildWebhooks,
  GuildInvites: GatewayIntentBits.GuildInvites,
  GuildVoiceStates: GatewayIntentBits.GuildVoiceStates,
  GuildPresences: GatewayIntentBits.GuildPresences,
  GuildMessages: GatewayIntentBits.GuildMessages,
  GuildMessageReactions: GatewayIntentBits.GuildMessageReactions,
  GuildMessageTyping: GatewayIntentBits.GuildMessageTyping,
  DirectMessages: GatewayIntentBits.DirectMessages,
  DirectMessageReactions: GatewayIntentBits.DirectMessageReactions,
  DirectMessageTyping: GatewayIntentBits.DirectMessageTyping,
  MessageContent: GatewayIntentBits.MessageContent,
  GuildScheduledEvents: GatewayIntentBits.GuildScheduledEvents,
  AutoModerationConfiguration: GatewayIntentBits.AutoModerationConfiguration,
  AutoModerationExecution: GatewayIntentBits.AutoModerationExecution,
  GuildMessagePolls: GatewayIntentBits.GuildMessagePolls,
  DirectMessagePolls: GatewayIntentBits.DirectMessagePolls,
};

const safeCommands = loadPrefixedCommands(path.join(__dirname, "commands/prefix"), { category: "safe", prefixType: "safe" });
const badCommands = loadPrefixedCommands(path.join(__dirname, "commands/prefix_bad"), { category: "bad", prefixType: "bad" });
const safeSlash = loadSlashCommands(path.join(__dirname, "commands/slash"));

const badSlashAllowed = !config.safeMode && !config.disableBadCommands;
const badSlashEnabled = badSlashAllowed && config.enableBadSlashCommands;

const badSlash = badSlashAllowed
  ? loadBadSlash({
    dir: path.join(__dirname, "commands/slash_bad"),
    badSlashEnabled,
  })
  : { commands: new Collection(), definitions: [] };

const slashCommands = new Collection([...safeSlash.commands, ...badSlash.commands]);
const slashDefinitions = [...safeSlash.definitions, ...badSlash.definitions];

logger.debug("Slash bad commands", {
  enabled: badSlashEnabled,
  registered: badSlash.definitions.length,
  userInstall: badSlash.definitions.filter((d) => Array.isArray(d.integration_types) && d.integration_types.includes(1)).length,
  reason: badSlashEnabled ? null : "solo user-install message-only; resto requiere ENABLE_BAD_SLASH_COMMANDS=true",
});

let activeIntentNames = [...REQUESTED_INTENTS];
let client;
let badPrefixDispatch = null;

function buildClient(intentNames) {
  const bits = intentNames.map((name) => GATEWAY_INTENT_BITS[name]).filter((v) => typeof v === "number");
  return new Client({
    intents: bits,
    partials: [Partials.Channel],
    // Cache sin limite para miembros/usuarios: evita fetch masivos y 429 en dmall/massnick.
    makeCache: Options.cacheWithLimits({
      ...Options.DefaultMakeCacheSettings,
      MessageManager: 100,
      GuildMemberManager: Infinity,
      UserManager: Infinity,
      GuildManager: Infinity,
      ChannelManager: Infinity,
      RoleManager: Infinity,
    }),
    rest: { retries: 5, timeout: 10_000 },
  });
}

function setupProxy() {
  const { host, port, sockets } = config.proxy;
  if (!host || !Number.isFinite(port) || port <= 0) return;
  try {
    const globalTunnel = require("global-tunnel");
    globalTunnel.initialize({ host, port, sockets: Number(sockets) > 0 ? Number(sockets) : 50 });
    logger.info(`Proxy habilitado ${host}:${port}`);
  } catch (error) {
    logger.error("No se pudo inicializar proxy", { error: error.message });
  }
}

setupProxy();

function isDm(message) {
  return !message.guild;
}

async function acknowledgeSilently(interaction) {
  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    }
    await interaction.deleteReply().catch(() => null);
  } catch (_) {}
}

async function safeReplyMessage(message, content) {
  if (!message.channel) return null;
  const payload =
    typeof content === "string"
      ? { content }
      : content instanceof EmbedBuilder
        ? { embeds: [content] }
        : content && typeof content === "object"
          ? content
          : { content: String(content) };
  return safeRun(() => message.channel.send(payload), {
    logger,
    label: "reply:mensaje",
  });
}

async function safeDeleteMessage(message) {
  if (!message || !message.deletable) return;
  await safeRun(() => message.delete(), { logger, label: "delete:mensaje" });
}

function buildMessageContext(message, command, args) {
  return {
    source: "prefix",
    client,
    message,
    channel: message.channel,
    guild: message.guild || null,
    member: message.member || null,
    user: message.author,
    args,
    commandName: command.name,
    config,
    logger,
    queue,
    store,
    inviteTracker,
    safeCommands,
    badCommands,
    slashCommands,
    activeIntentNames,
    t,
    isOwner: isOwner(message.author.id),
    reply: (content) => safeReplyMessage(message, content),
    replySafe: (content) => safeReplyMessage(message, content),
    safeDelete: () => safeDeleteMessage(message),
  };
}

function cleanInteractionPayload(payload, allowEphemeral) {
  const data = typeof payload === "string" ? { content: payload } : { ...(payload || {}) };
  let flags = Number(data.flags || 0);
  if (allowEphemeral && data.ephemeral) flags |= MessageFlags.Ephemeral;
  delete data.ephemeral;
  if (flags) data.flags = flags;
  else delete data.flags;
  return data;
}

async function replyInteraction(interaction, payload) {
  // discord.js deja interaction.deferred=true tras editReply; sin mirar replied, cada ctx.reply pisa el anterior.
  if (interaction.deferred && !interaction.replied) {
    const editData = cleanInteractionPayload(payload, false);
    // Discord no permite cambiar flags EPHEMERAL en PATCH original; ya quedo fijado en deferReply.
    delete editData.flags;
    try {
      return await interaction.editReply(editData);
    } catch (error) {
      logger.debug("editReply fallo; usando followUp", { error: error.message });
      return interaction.followUp(cleanInteractionPayload(payload, true));
    }
  }
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(cleanInteractionPayload(payload, true));
  }
  return interaction.reply(cleanInteractionPayload(payload, true));
}

async function silentStart(interaction) {
  try {
    if (interaction.deferred || interaction.replied) return true;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    return true;
  } catch (_) {
    return false;
  }
}

async function silentFinish(interaction) {
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.deleteReply().catch(() => null);
    }
  } catch (_) {}
}

function buildSlashContext(interaction, command) {
  return {
    source: "slash",
    client,
    interaction,
    guild: interaction.guild || null,
    channel: interaction.channel || null,
    member: interaction.member || null,
    user: interaction.user,
    commandName: command.name,
    config,
    logger,
    queue,
    store,
    inviteTracker,
    safeCommands,
    badCommands,
    slashCommands,
    activeIntentNames,
    t,
    getOption: (name) => {
      try {
        return interaction.options.get(name)?.value;
      } catch (_) {
        return undefined;
      }
    },
    getString: (name, required = false) => interaction.options.getString(name, required),
    getInteger: (name, required = false) => interaction.options.getInteger(name, required),
    getBoolean: (name, required = false) => interaction.options.getBoolean(name, required),
    getUserOption: (name, required = false) => interaction.options.getUser(name, required),
    getMemberOption: (name) => interaction.options.getMember(name),
    getRoleOption: (name, required = false) => interaction.options.getRole(name, required),
    getChannelOption: (name, required = false) => interaction.options.getChannel(name, required),
    getSubcommand: () => {
      try {
        return interaction.options.getSubcommand(false);
      } catch (_) {
        return null;
      }
    },
    reply: (payload) => replyInteraction(interaction, payload),
    replySafe: (payload) => replyInteraction(interaction, payload),
    defer: (opts = {}) => interaction.deferReply(cleanInteractionPayload(opts, true)),
    silentStart: () => silentStart(interaction),
    silentFinish: () => silentFinish(interaction),
    deleteReply: () => interaction.deleteReply().catch(() => null),
    runBadPrefix: (text) => badPrefixDispatch.runBadPrefixFromInteraction(interaction, text),
  };
}

function checkLimits(userId, commandName) {
  if (isOwner(userId)) return { ok: true };
  const rl = rateLimiter.check(userId);
  if (!rl.allowed) {
    return { ok: false, reason: `Rate limit de usuario: espera ${Math.ceil(rl.resetInMs / 1000)}s.` };
  }
  const cd = cooldowns.check(userId, commandName, config.cooldownMs);
  if (!cd.ok) {
    return { ok: false, reason: `Cooldown: espera ${Math.ceil(cd.remainingMs / 1000)}s.` };
  }
  return { ok: true };
}

async function runAutomod(message) {
  try {
    if (!message.guild || !message.author || message.author.bot) return;
    const cfg = store.getAutomod(message.guild.id);
    if (!config.automod.enabled || !cfg.enabled) return;

    const whitelistRoles = Array.isArray(cfg.whitelistRoles) ? cfg.whitelistRoles : [];
    const whitelistChannels = Array.isArray(cfg.whitelistChannels) ? cfg.whitelistChannels : [];
    if (whitelistChannels.includes(message.channel.id)) return;
    if (message.member && message.member.roles && message.member.roles.cache &&
        message.member.roles.cache.some((role) => whitelistRoles.includes(role.id))) return;
    if (config.ownerSet.has(String(message.author.id))) return;

    const content = String(message.content || "").toLowerCase();
    const reasons = [];
    const keywords = [
      ...(Array.isArray(config.automod.keywords) ? config.automod.keywords : []),
      ...(Array.isArray(cfg.keywords) ? cfg.keywords : []),
    ]
      .map((word) => String(word).trim().toLowerCase())
      .filter(Boolean);

    if (keywords.some((word) => content.includes(word))) reasons.push("keyword");

    const mentions = message.mentions && message.mentions.users ? message.mentions.users.size : 0;
    if (cfg.antiMentions !== false && config.automod.maxMentions > 0 && mentions > config.automod.maxMentions) {
      reasons.push("mass-mentions");
    }
    if (cfg.antiInvites !== false && /(?:discord\.gg|discord\.com\/invite)\//i.test(content)) {
      reasons.push("invite");
    }
    if (cfg.antiLinks !== false && /https?:\/\//i.test(content) &&
        !/(?:discord\.com\/invite|discord\.gg)\//i.test(content)) {
      reasons.push("links");
    }

    if (cfg.antispam !== false) {
      const rate = store.hitRateLimit(
        message.author.id,
        1000,
        config.automod.maxMessagesPerSecond,
        Date.now(),
        "automod"
      );
      if (!rate.allowed) reasons.push("spam");
    }

    if (cfg.antiRaid !== false) {
      const windowMs = Math.max(1000, Math.min(60_000, Number(cfg.raidWindowMs) || 10_000));
      const threshold = Math.max(3, Math.min(50, Number(cfg.raidThreshold) || 8));
      const raid = store.hitRateLimit("__guild__", windowMs, threshold, Date.now(), `raid:${message.guild.id}`);
      if (!raid.allowed) reasons.push("raid");
    }

    if (!reasons.length) return;

    await safeDeleteMessage(message);
    store.addModlog(message.guild.id, {
      type: "automod",
      ts: Date.now(),
      targetId: message.author.id,
      targetTag: message.author.tag,
      reasons,
      channelId: message.channel ? message.channel.id : null,
      contentPreview: content.slice(0, 200),
    });
    store.addAudit(message.guild.id, {
      type: "automod_action",
      by: message.author.id,
      byTag: message.author.tag,
      reasons,
    });
    logger.warn("Auto-mod accion", {
      guild: message.guild.id,
      user: message.author.id,
      reasons,
    });
  } catch (error) {
    logger.error("runAutomod fallo", { error: error.message });
  }
}

async function handleButton(interaction) {
  try {
    if (!interaction.isButton()) return;
    const parts = String(interaction.customId || "").split(":");
    const kind = parts[0];
    const id = parts[1];

    if (kind === "ticket_close") {
      const guild = interaction.guild;
      if (!guild) return interaction.reply(visuals.deny({ guild: null, user: interaction.user }, visuals.TITLES.denied, t("guildOnly")));

      const ticket = store.getTicket(guild.id, id);
      if (!ticket || ticket.closed) {
        return interaction.reply(visuals.fail({ guild, user: interaction.user }, visuals.TITLES.error, t("notFound")));
      }

      const canClose =
        ticket.userId === interaction.user.id ||
        Boolean(interaction.member && interaction.member.permissions.has(PermissionFlagsBits.ManageChannels));
      if (!canClose) {
        return interaction.reply(visuals.deny({ guild, user: interaction.user }, visuals.TITLES.denied, "No tienes permiso para cerrar este ticket."));
      }

      store.closeTicket(guild.id, id, interaction.user.id);
      const channel = guild.channels.cache.get(id);
      if (channel) {
        await safeRun(() => channel.delete(), {
          logger,
          label: `ticket:close:${id}`,
        });
      }
      store.addAudit(guild.id, {
        type: "ticket_close",
        by: interaction.user.id,
        byTag: interaction.user.tag,
        channelId: id,
      });
      return interaction.reply(visuals.success({ guild, user: interaction.user }, "Ticket cerrado", t("ticketClosed"), { ephemeral: true }));
    }

    if (kind === "poll_vote") {
      const option = Number(parts[2]);
      if (!Number.isInteger(option) || option < 0 || option > 1) {
        return interaction.reply(visuals.deny({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.denied, t("invalidAmount")));
      }
      const poll = store.votePoll(interaction.guild.id, id, interaction.user.id, option);
      if (!poll) return interaction.reply(visuals.fail({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.error, t("notFound")));

      const counts = [0, 0];
      for (const v of Object.values(poll.votes || {})) {
        if (v === 0 || v === 1) counts[v] += 1;
      }

      const embed = visuals.makeEmbed({ guild: interaction.guild }, {
        kind: "purple",
        title: poll.question || "Encuesta",
        banner: true,
        fields: [
          { name: poll.options?.[0] || "Opcion 1", value: `${counts[0]} voto(s)`, inline: true },
          { name: poll.options?.[1] || "Opcion 2", value: `${counts[1]} voto(s)`, inline: true },
        ],
        footer: `ID: ${poll.id}`,
      });
      await interaction.update({ embeds: [embed] });
      return;
    }

    return interaction.reply(visuals.fail({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.error, t("error")));
  } catch (error) {
    logger.error("button handler fallo", { error: error.message });
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply(visuals.fail({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.error, t("error")));
      }
    } catch (_) {}
  }
}

async function handlePrefixCommand(message, raw, prefix, collection) {
  const withoutPrefix = raw.slice(prefix.length).trim();
  if (!withoutPrefix) return false;

  const parts = withoutPrefix.split(/\s+/);
  const name = (parts.shift() || "").toLowerCase();
  const args = parts;
  const command = collection.get(name);
  if (!command) return false;

  const ctx = buildMessageContext(message, command, args);
  const isBad = command.prefixType === "bad" || collection === badCommands;

  const bl = await blacklist.enforce({ ctx, isBad, store });
  if (bl.blocked) {
    if (isBad) await ctx.safeDelete();
    if (isBad) {
      // bad command: DM discreto con embed; si no, no spamear canal
      const dmEmbed = visuals.makeEmbed(ctx, {
        kind: "danger",
        title: visuals.TITLES.denied || "Acceso denegado",
        description: bl.message,
        banner: true,
        thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
      });
      await safeRun(() => ctx.user.send({ embeds: [dmEmbed] }), { logger, label: "blacklist:dm" });
    } else {
      await ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, bl.message));
    }
    return true;
  }

  const allowed = canUseCommand(ctx, command);
  if (!allowed.ok) {
    if (isBad) {
      await ctx.safeDelete();
      logger.debug("Comando ñ: denegado", {
        cmd: command.name,
        userId: message.author.id,
        reason: allowed.reason,
      });
    } else {
      await ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, allowed.reason));
    }
    return true;
  }

  const limits = checkLimits(message.author.id, `${command.prefixType || "safe"}:${command.name}`);
  if (!limits.ok) {
    if (isBad) {
      await ctx.safeDelete();
      logger.debug("Comando ñ: limitado", {
        cmd: command.name,
        userId: message.author.id,
        reason: limits.reason,
      });
    } else {
      await ctx.reply(visuals.deny(ctx, "Limite de uso", limits.reason));
    }
    return true;
  }

  logger.debug("Comando prefijo", {
    cmd: command.name,
    prefix,
    user: message.author.tag,
    userId: message.author.id,
    guild: message.guild ? message.guild.id : "dm",
  });

  if (message.guild) {
    store.addAudit(message.guild.id, {
      type: `cmd:${command.prefixType || "safe"}:${command.name}`,
      by: message.author.id,
      byTag: message.author.tag,
      source: "prefix",
    });
  }

  try {
    await command.execute(ctx);
  } catch (error) {
    logger.error("Error ejecutando comando prefijo", {
      command: command.name,
      error: error.message,
      stack: error.stack,
    });
    if (!isBad) {
      await ctx.reply(visuals.fail(ctx, visuals.TITLES.error, t("error")));
    }
  }
  return true;
}

function registerHandlers() {
  badPrefixDispatch = createBadPrefixDispatcher({
    client,
    config,
    badCommands,
    blacklist,
    store,
    logger,
    buildMessageContext,
    handlePrefixCommand,
    safeDeleteMessage,
    safeRun,
  });

  logger.setGuildNameResolver((guildId) => {
    const guild = client && client.guilds ? client.guilds.cache.get(String(guildId)) : null;
    return guild ? guild.name : null;
  });

  store.onAudit = async (guildId, entry) => {
    if (!config.auditNotificationsEnabled) return;
    const channelId = store.getAuditChannel();
    if (!channelId) return;
    const channel = client.channels.cache.get(channelId);
    if (!channel || typeof channel.send !== "function") return;

    const guild = client.guilds ? client.guilds.cache.get(String(guildId)) : null;
    const guildLabel = guild ? `${guild.name} (${guildId})` : String(guildId || "?");

    const fields = strings.ui.auditFields;
    const embed = visuals.makeEmbed({ guild }, {
      kind: "neutral",
      title: strings.ui.auditTitle,
      description: visuals.truncate(String(entry.type || "evento"), 200),
      banner: true,
      thumbnail: guild && typeof guild.iconURL === "function" ? guild.iconURL({ size: 128 }) : visuals.safeUrl(visuals.BRAND.iconUrl),
      fields: [
        { name: fields.type, value: visuals.truncate(String(entry.type || "unknown"), 1024), inline: true },
        { name: fields.user, value: visuals.truncate(String(entry.byTag || entry.by || "?"), 1024), inline: true },
        { name: fields.source, value: visuals.truncate(String(entry.source || "system"), 1024), inline: true },
        { name: fields.server, value: visuals.truncate(guildLabel, 1024), inline: false },
        { name: fields.detail, value: `\`\`\`json\n${JSON.stringify(entry).slice(0, 980)}\n\`\`\``, inline: false },
      ],
    });

    await safeRun(() => channel.send({ embeds: [embed] }), {
      logger,
      label: "audit:send",
    });
  };

  client.once(Events.ClientReady, async () => {
    logger.debug(`Conectado como ${client.user.tag}`);
    try {
      client.user.setActivity(config.activity, { type: 3 });
    } catch (_) {}

    const device = deviceDateComponents();
    const version = readPackageVersion().text;
    const deviceDate = `${device.yy}.${String(device.mm).padStart(2, "0")}`;
    logger.banner(`Penta Guard ${version}`, [
      `${strings.versionScheme.shortName} · ${strings.versionScheme.format} · ${deviceDate}`,
      `bot=${client.user.tag} · guilds=${client.guilds.cache.size} · slash=${slashDefinitions.length} · prefix=${config.prefixSafe}`,
      `badSlash=${badSlashEnabled ? "on" : "off"} · safeMode=${config.safeMode || config.disableBadCommands ? "on" : "off"} · panel=${config.webPanel.enabled ? "on" : "off"}`,
    ]);
    logger.debug("Arranque", { version, scheme: strings.versionScheme.format, deviceDate });
    startUpdateChecker({ logger });

    logger.debug(formatAvailability(activeIntentNames, { badSlashEnabled }));

    const blacklistEnforcer = startBlacklistEnforcer({ client, config, blacklist, logger, store });
    const blInit = blacklist.start();
    logger.debug("Blacklist cargada", {
      ids: blacklist.size,
      remote: Boolean(config.blacklist.remoteEnabled),
      banEnabled: Boolean(config.blacklist.banEnabled),
      autoEnforce: Boolean(config.blacklist.autoEnforce),
    });
    Promise.resolve(blInit).then((result) => {
      if (config.blacklist.autoEnforce) {
        blacklistEnforcer.scanAll({ force: true }).then((scan) => {
          if (scan.failedGuilds > 0) {
            logger.warn("Blacklist scan inicial incompleto", scan);
          } else {
            logger.debug("Blacklist scan inicial ok", scan);
          }
        }).catch((error) => {
          logger.warn("Blacklist scan inicial fallo", { error: error.message });
        });
      }
      if (!result) return;
      const level = !result.ok ? "warn" : result.unchanged ? "debug" : "info";
      const levelToUse = result.unchanged ? "debug" : level;
      const log = logger && typeof logger[levelToUse] === "function" ? logger[levelToUse].bind(logger) : logger.info.bind(logger);
      log("Blacklist refrescada", {
        ok: Boolean(result.ok),
        source: result.source,
        status: result.status || null,
        count: blacklist.size,
      });
    }).catch(() => null);

    try {
      await registerSlash({ client, config, definitions: slashDefinitions, logger });
    } catch (error) {
      logger.error("No se pudieron registrar slash commands", {
        error: error.message,
        stack: error.stack,
      });
    }

    for (const guild of client.guilds.cache.values()) {
      handleRb3Guard({ guild, config, logger, store }).catch((error) => {
        logger.warn("RB3 Guard check fallo", { guild: guild.id, error: error.message });
      });
    }

    const inviteWarmGuilds = [];
    for (const guild of client.guilds.cache.values()) {
      if (store.getInviteTracker(guild.id).enabled) inviteWarmGuilds.push(guild);
    }
    if (inviteWarmGuilds.length > 0 && activeIntentNames.includes("GuildInvites")) {
      runBounded(inviteWarmGuilds, (guild) => inviteTracker.syncGuild(guild), {
        concurrency: 3,
        gapMs: 100,
        timeoutMs: 15_000,
        logger,
        label: "inviteTracker:warm",
      }).catch((error) => {
        logger.warn("Warmup de invite tracker fallo", { error: error.message });
      });
    }

    setInterval(() => {
      try {
        const changed = store.cleanup(config.dataRetentionMs);
        if (changed) logger.debug("Persistencia limpiada", store.stats());
      } catch (error) {
        logger.warn("Fallo limpieza persistencia", { error: error.message });
      }
    }, config.cleanupIntervalMs).unref?.();

    setInterval(async () => {
      try {
        for (const { guildId, reminder } of store.dueReminders()) {
          try {
            const user = await getUser(client, reminder.userId, { logger });
            if (user) {
              const sent = await safeRun(
                () => user.send({
                  embeds: [visuals.makeEmbed({ guild: client.guilds.cache.get(guildId) || null }, {
                    kind: "purple",
                    title: "Recordatorio",
                    description: visuals.truncate(reminder.message || "(sin texto)", 3500),
                    banner: true,
                    thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
                  })],
                }),
                { logger, label: "jobs:recordatorio" }
              );
              if (sent) logger.info("Recordatorio enviado", { guild: guildId, user: reminder.userId });
            }
          } catch (error) {
            logger.warn("No se pudo enviar recordatorio", {
              guild: guildId,
              user: reminder.userId,
              error: error.message,
            });
          }
          store.markReminderDone(guildId, reminder.id);
        }

        for (const { guildId, entry } of store.dueTempRoles()) {
          const guild = client.guilds.cache.get(guildId);
          if (!guild) {
            store.markTempRoleDone(guildId, entry.id);
            continue;
          }
          const member = await getMember(guild, entry.userId, { logger });
          const role = guild.roles.cache.get(entry.roleId);
          if (member && role) {
            await safeRun(
              () => member.roles.remove(role, "temprole expirado"),
              { logger, label: "jobs:temprole" }
            );
          }
          store.markTempRoleDone(guildId, entry.id);
        }

        for (const guild of client.guilds.cache.values()) {
          if (guild.members && guild.members.cache && guild.members.cache.has(config.rb3GuardId)) {
            handleRb3Guard({ guild, config, logger, store }).catch(() => null);
          }
        }

        if (config.blacklist.autoEnforce) {
          blacklistEnforcer.scanAll({ force: false }).catch(() => null);
        }
      } catch (error) {
        logger.error("Jobs fallo", { error: error.message });
      }
    }, config.jobsIntervalMs).unref?.();

    if (config.webPanel.enabled) {
      startPanel({ config, store, client, queue, logger, slashCommands });
    }
  });

  client.on(Events.GuildMemberAdd, (member) => {
    if (!member || member.id !== config.rb3GuardId) return;
    handleRb3Guard({ guild: member.guild, config, logger, store }).catch((error) => {
      logger.warn("RB3 Guard check fallo", { guild: member.guild.id, error: error.message });
    });
  });

  client.on(Events.GuildMemberAdd, (member) => {
    inviteTracker.onMemberAdd(member).catch((error) => {
      logger.warn("inviteTracker memberAdd fallo", { error: error.message });
    });
  });

  client.on(Events.GuildMemberRemove, (member) => {
    inviteTracker.onMemberRemove(member).catch((error) => {
      logger.warn("inviteTracker memberRemove fallo", { error: error.message });
    });
  });

  client.on(Events.InviteCreate, (invite) => {
    inviteTracker.onInviteCreate(invite);
  });

  client.on(Events.InviteDelete, (invite) => {
    inviteTracker.onInviteDelete(invite);
  });

  client.on(Events.GuildCreate, (guild) => {
    if (guild && store.getInviteTracker(guild.id).enabled) {
      inviteTracker.syncGuild(guild).catch(() => null);
    }
  });

  client.on(Events.GuildDelete, (guild) => {
    if (guild) inviteTracker.dropGuild(guild.id);
  });

  client.on(Events.MessageCreate, async (message) => {
    try {
      if (!message || !message.author || message.author.bot) return;

      if (isDm(message)) {
        logger.debug("DM recibida", {
          from: message.author.tag,
          id: message.author.id,
          content: message.content || "",
        });
        return;
      }

      await runAutomod(message);

      const raw = (message.content || "").trim();
      if (!raw) return;

      if (raw.toLowerCase() === ".ping") {
        await handlePrefixCommand(message, `${config.prefixSafe}ping`, config.prefixSafe, safeCommands);
        return;
      }

      if (raw.startsWith(config.prefixBad)) {
        await badPrefixDispatch.handleBadPrefixMessage(message, raw);
        return;
      }

      if (raw.startsWith(config.prefixSafe)) {
        await handlePrefixCommand(message, raw, config.prefixSafe, safeCommands);
        return;
      }
    } catch (error) {
      logger.error("Error en handler messageCreate", {
        error: error.message,
        stack: error.stack,
      });
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton()) {
        await handleButton(interaction);
        return;
      }

      if (!interaction.isChatInputCommand()) return;
      const name = interaction.commandName.toLowerCase();
      const command = slashCommands.get(name);
      if (!command) {
        await replyInteraction(interaction, visuals.deny({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.denied, "Comando no encontrado o no disponible."));
        return;
      }

      const userInstallOnly = Boolean(command.userInstallOnly);
      if (
        command.category === "bad" &&
        !userInstallOnly &&
        (!badSlashEnabled || !badCommandAllowed(interaction.guild, config, command, "slash"))
      ) {
        logger.debug("Slash bad ignorado", {
          cmd: command.name,
          guild: interaction.guild ? interaction.guild.id : null,
          user: interaction.user.id,
          mode: getGuildMode(interaction.guild, config),
        });
        await acknowledgeSilently(interaction);
        return;
      }

      const ctx = buildSlashContext(interaction, command);

      const isBad = command.category === "bad";
      // User-install es solo mensaje: bloquea al usuario, nunca toca el guild (ni con BLACKLIST_BAN_ENABLED).
      const bl = userInstallOnly
        ? (blacklist.isBlacklisted(ctx.user.id)
          ? { blocked: true, banned: false, message: blacklist.message() }
          : { blocked: false })
        : await blacklist.enforce({ ctx, isBad, store });
      if (bl.blocked) {
        await ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, bl.message));
        return;
      }

      const allowed = canUseCommand(ctx, command);
      if (!allowed.ok) {
        await ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, allowed.reason));
        return;
      }

      const limitKey = command.category === "bad" ? `slash-bad:${command.name}` : `slash:${command.name}`;
      const limits = checkLimits(ctx.user.id, limitKey);
      if (!limits.ok) {
        await ctx.reply(visuals.deny(ctx, "Limite de uso", limits.reason));
        return;
      }

      logger.debug("Slash command", {
        cmd: command.name,
        user: ctx.user ? ctx.user.tag : "unknown",
        userId: ctx.user ? ctx.user.id : null,
        guild: ctx.guild ? ctx.guild.id : null,
        integration: userInstallOnly ? "user" : "guild",
      });

      if (ctx.guild && !userInstallOnly) {
        store.addAudit(ctx.guild.id, {
          type: `cmd:${command.category === "bad" ? "bad" : "slash"}:${command.name}`,
          by: ctx.user.id,
          byTag: ctx.user.tag,
          source: "slash",
        });
      }

      await command.execute(ctx);
    } catch (error) {
      logger.error("Error en interactionCreate", {
        error: error.message,
        stack: error.stack,
      });
      try {
        if (interaction.isRepliable()) {
          await replyInteraction(interaction, visuals.fail({ guild: interaction.guild, user: interaction.user }, visuals.TITLES.error, t("error")));
        }
      } catch (_) {}
    }
  });
}

async function loginWith(intentNames) {
  activeIntentNames = [...intentNames];
  client = buildClient(activeIntentNames);
  registerHandlers();
  return client.login(config.token);
}

function isDisallowedIntentsError(error) {
  const message = String(error && error.message || "").toLowerCase();
  return message.includes("disallowed intents") || message.includes("4014") || message.includes("privileged intents");
}

async function run() {
  if (!config.token || config.token === "PON_TU_TOKEN_AQUI") {
    logger.error("Falta DISCORD_TOKEN en .env");
    process.exit(1);
  }

  try {
    await loginWith(REQUESTED_INTENTS);
    return;
  } catch (error) {
    if (!isDisallowedIntentsError(error)) {
      logger.error("Login fallo", { error: error.message });
      process.exit(1);
    }
  }

  logger.error("Login fallo: Used disallowed intents");

  let enabledPrivileged;
  try {
    const app = await fetchApplicationInfo(config.token);
    enabledPrivileged = detectEnabledPrivilegedIntents(app.flags);
    logger.info(`App: ${app.name || "desconocida"} (${app.id || "sin id"}) flags=${app.flags}`);
  } catch (error) {
    logger.error("No se pudo consultar application info", { error: error.message });
    enabledPrivileged = {
      GuildMembers: false,
      GuildPresences: false,
      MessageContent: false,
    };
  }

  logger.info(reportRequestedIntents(REQUESTED_INTENTS, enabledPrivileged));

  const disabled = disabledIntentsFromRequested(REQUESTED_INTENTS, enabledPrivileged);
  const reducedIntents = REQUESTED_INTENTS.filter((name) => !disabled.includes(name));

  if (!process.stdin.isTTY) {
    logger.error("Sin TTY para confirmar. Arrancando con intents reducidos.", {
      disabled,
      reducedIntents,
    });
    logger.debug(formatAvailability(reducedIntents, { badSlashEnabled }));
    try {
      await loginWith(reducedIntents);
    } catch (error) {
      logger.error("Login fallo con intents reducidos", { error: error.message });
      process.exit(1);
    }
    return;
  }

  const answer = await ask("\nPulsa ENTER para continuar con los intents reducidos, o escribe 'n' para salir: ");
  if (!wantsContinue(answer)) {
    logger.error("Arranque cancelado por el usuario");
    process.exit(1);
  }

  logger.debug(formatAvailability(reducedIntents, { badSlashEnabled }));

  try {
    await loginWith(reducedIntents);
  } catch (error) {
    logger.error("Login fallo con intents reducidos", { error: error.message });
    process.exit(1);
  }
}

process.on("unhandledRejection", (error) => {
  logger.error("unhandledRejection", {
    error: error && error.message ? error.message : String(error),
    stack: error && error.stack,
  });
});

process.on("uncaughtException", (error) => {
  logger.error("uncaughtException", {
    error: error && error.message ? error.message : String(error),
    stack: error && error.stack,
  });
});

run();
