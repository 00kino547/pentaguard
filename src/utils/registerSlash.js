const DEFAULT_BRIDGE_MS = 15_000;

function logInfo(logger, message, meta) {
  if (!logger) return;
  const fn = logger.debug || logger.info || logger.log;
  if (typeof fn === "function") fn.call(logger, message, meta);
}

function logWarn(logger, message, meta) {
  if (!logger) return;
  const fn = logger.warn || logger.info || logger.log;
  if (typeof fn === "function") fn.call(logger, message, meta);
}

function isUserInstallDefinition(definition) {
  return Boolean(
    definition &&
    (Array.isArray(definition.integration_types) || Array.isArray(definition.contexts))
  );
}

function stripGlobalOnlyFields(definition) {
  const { integration_types, contexts, ...guildDefinition } = definition;
  return guildDefinition;
}

function parseIdList(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : String(value).split(/[\s,]+/);
  return Array.from(new Set(list.map((v) => String(v).trim()).filter(Boolean)));
}

function dedupeDefinitions(definitions) {
  const seen = new Set();
  const out = [];
  for (const def of definitions || []) {
    if (!def || !def.name) continue;
    const key = `${Number(def.type || 1)}:${String(def.name).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(def);
  }
  return out;
}

function normalizeChoice(choice) {
  return {
    name: String(choice.name || ""),
    value: typeof choice.value === "number" ? choice.value : String(choice.value),
  };
}

function normalizeOption(option) {
  const out = {
    name: String(option.name || ""),
    type: Number(option.type),
    description: String(option.description || ""),
    required: Boolean(option.required),
  };
  const minValue = option.min_value ?? option.minValue;
  const maxValue = option.max_value ?? option.maxValue;
  const minLength = option.min_length ?? option.minLength;
  const maxLength = option.max_length ?? option.maxLength;
  const channelTypes = option.channel_types ?? option.channelTypes;
  if (minValue !== undefined && minValue !== null) out.min_value = Number(minValue);
  if (maxValue !== undefined && maxValue !== null) out.max_value = Number(maxValue);
  if (minLength !== undefined && minLength !== null) out.min_length = Number(minLength);
  if (maxLength !== undefined && maxLength !== null) out.max_length = Number(maxLength);
  if (Array.isArray(channelTypes) && channelTypes.length) {
    out.channel_types = channelTypes.map(Number).sort((a, b) => a - b);
  }
  if (Array.isArray(option.choices) && option.choices.length) {
    out.choices = option.choices.map(normalizeChoice).sort((a, b) => a.name.localeCompare(b.name));
  }
  if (Array.isArray(option.options) && option.options.length) {
    out.options = option.options.map(normalizeOption).sort((a, b) => a.name.localeCompare(b.name));
  }
  return out;
}

function normalizeDefinition(def) {
  const rawTypes = def.integration_types || def.integrationTypes;
  const integrationTypes = Array.isArray(rawTypes) && rawTypes.length
    ? rawTypes.map(Number).sort((a, b) => a - b)
    : [0];
  const out = {
    type: Number(def.type || 1),
    name: String(def.name || "").toLowerCase(),
    description: String(def.description || ""),
    integration_types: integrationTypes,
    options: Array.isArray(def.options) ? def.options.map(normalizeOption).sort((a, b) => a.name.localeCompare(b.name)) : [],
  };
  // Solo comparamos campos opcionales si el local los fija: Discord rellena defaults distintos segun tipo.
  if (Array.isArray(def.contexts) && def.contexts.length) {
    out.contexts = def.contexts.map(Number).sort((a, b) => a - b);
  }
  if (def.nsfw) out.nsfw = true;
  return out;
}

function definitionsMatch(existingCollection, localDefinitions) {
  if (!existingCollection || typeof existingCollection.values !== "function") return false;
  const existing = Array.from(existingCollection.values()).map(normalizeDefinition);
  const local = (localDefinitions || []).map(normalizeDefinition);
  if (existing.length !== local.length) return false;

  const keyOf = (d) => `${d.type}:${d.name}`;
  const byKey = new Map(existing.map((d) => [keyOf(d), d]));
  for (const l of local) {
    const e = byKey.get(keyOf(l));
    if (!e) return false;
    const comparableE = { ...e };
    if (!l.contexts) delete comparableE.contexts;
    if (!l.nsfw) delete comparableE.nsfw;
    if (JSON.stringify(comparableE) !== JSON.stringify(l)) return false;
  }
  return true;
}

function resolveSlashScope(config = {}) {
  const guildIds = parseIdList(
    config.slashGuildIds && config.slashGuildIds.length ? config.slashGuildIds : config.guildId
  );
  const raw = String(config.slashScope || "").trim().toLowerCase();
  const aliases = {
    hybrid: "instant",
    bridge: "instant",
    "guild-only": "guild",
    "guild_only": "guild",
    "global-only": "global",
    "global_only": "global",
  };
  let mode = aliases[raw] || raw;
  if (!["instant", "guild", "global", "both"].includes(mode)) {
    mode = guildIds.length > 0 ? "instant" : "global";
  }
  if (["instant", "guild", "both"].includes(mode) && guildIds.length === 0) {
    mode = "global";
  }
  return { mode, guildIds };
}

async function setGlobalCommands(client, definitions, logger, note) {
  const result = await client.application.commands.set(dedupeDefinitions(definitions));
  logInfo(logger, `Slash commands globales aplicados (${result.size})`, {
    scope: "global",
    count: result.size,
    note: note || "global",
  });
  return result;
}

async function setGuildCommands(client, guildId, definitions, logger) {
  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) {
    logger.warn("No se encontro el guild para registro slash", { guild: guildId });
    throw new Error(`Guild ${guildId} no encontrado para registro slash`);
  }
  const result = await guild.commands.set(dedupeDefinitions(definitions));
  logInfo(logger, `Slash commands de guild aplicados (${result.size})`, {
    scope: `guild:${guildId}`,
    count: result.size,
  });
  return result;
}

async function applyGuildSets(client, guildIds, defs, logger) {
  const settled = await Promise.allSettled(
    guildIds.map((id) => setGuildCommands(client, id, defs, logger))
  );
  const failures = [];
  let okCount = 0;
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") okCount += 1;
    else {
      const id = guildIds[i];
      failures.push({ key: `guild:${id}`, error: r.reason });
    }
  });
  return { failures, okCount };
}

function makeBridgeCleanup(client, guildIds, logger, bridgeMs) {
  let done = false;
  let timer = null;
  let resolveDone = null;
  const donePromise = new Promise((resolve) => { resolveDone = resolve; });

  const cleanup = async () => {
    if (done) return donePromise;
    done = true;
    if (timer) clearTimeout(timer);
    const { failures } = await applyGuildSets(client, guildIds, [], logger);
    for (const f of failures) {
      logWarn(logger, "No se pudo retirar el puente slash temporal de un guild", {
        scope: f.key,
        error: f.error && f.error.message ? f.error.message : String(f.error),
      });
    }
    logInfo(logger, "Puente temporal de guild retirado; quedan solo slash globales", {
      guilds: guildIds,
      failures: failures.length,
    });
    resolveDone();
    return undefined;
  };

  if (bridgeMs > 0) {
    timer = setTimeout(() => {
      cleanup().catch(() => null);
    }, bridgeMs);
    if (typeof timer.unref === "function") timer.unref();
  } else {
    done = true;
    resolveDone();
  }

  return { cleanup, getTimer: () => timer };
}

async function registerInstant({ client, guildIds, cleanDefs, guildDefs, logger, config }) {
  const bridgeMsRaw = Number(config.slashBridgeMs);
  const bridgeMs = Number.isFinite(bridgeMsRaw) && bridgeMsRaw >= 0 ? bridgeMsRaw : DEFAULT_BRIDGE_MS;

  let existing = null;
  try {
    existing = await client.application.commands.fetch();
  } catch (_) {
    existing = null;
  }
  const alreadySynced = Boolean(existing) && definitionsMatch(existing, cleanDefs);

  if (alreadySynced) {
    // Los globales ya contienen exactamente esta version (ya propagados):
    // no hacemos PUT global de nuevo ni creamos puente; solo limpiamos guilds para que quede 1 sola entrada.
    const tasks = guildIds.map((id) => ({
      key: `guild:${id}`,
      run: () => setGuildCommands(client, id, [], logger),
    }));
    const settled = await Promise.allSettled(tasks.map((t) => t.run()));
    const failures = [];
    let okCount = 0;
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") okCount += 1;
      else failures.push({ key: tasks[i].key, error: r.reason });
    });
    for (const f of failures) {
      logWarn(logger, "Fallo parcial en limpieza de slash (modo instant ya sincronizado)", {
        scope: f.key,
        error: f.error && f.error.message ? f.error.message : String(f.error),
      });
    }
    if (okCount === 0 && tasks.length > 0) {
      throw new Error(`No se pudo registrar slash commands: ${failures.map((f) => f.key).join(", ")}`);
    }
    logInfo(logger, "Slash global ya sincronizado; sin puente de guild (0 duplicados)", {
      guilds: guildIds,
      count: cleanDefs.length,
    });
    return {
      scope: "instant",
      bridged: false,
      cleanupTimer: null,
      cleanup: async () => {},
      global: null,
      guild: null,
      failures: failures.map((f) => f.key),
    };
  }

  // Cambios en los comandos: global + puente temporal de guild para tenerlos al instante en GUILD_ID.
  const bridge = makeBridgeCleanup(client, guildIds, logger, bridgeMs);
  const globalPromise = setGlobalCommands(client, cleanDefs, logger, "global + puente temporal de guild");
  const guildBridgePromise = applyGuildSets(client, guildIds, guildDefs, logger);
  const [globalSettled, guildResult] = await Promise.allSettled([globalPromise, guildBridgePromise]);

  const globalFailed = globalSettled.status === "rejected";
  const guildFailedAll = guildResult.status === "fulfilled" ? guildResult.value.okCount === 0 : true;
  if (globalFailed && guildFailedAll) {
    throw new Error(`No se pudo registrar slash commands: global y puente de guild fallaron`);
  }

  const failures = [];
  if (globalFailed) failures.push("global");
  if (guildResult.status === "fulfilled") {
    for (const f of guildResult.value.failures) failures.push(f.key);
  } else {
    failures.push(...guildIds.map((id) => `guild:${id}`));
  }

  logInfo(logger, `Slash globales registrados con puente temporal (${bridgeMs}ms)`, {
    guilds: guildIds,
    count: cleanDefs.length,
    bridgeCount: guildDefs.length,
    failures: failures.length,
  });

  return {
    scope: "instant",
    bridged: true,
    cleanupTimer: bridge.getTimer(),
    cleanup: bridge.cleanup,
    global: globalSettled.status === "fulfilled" ? globalSettled.value : null,
    guild: guildResult.status === "fulfilled" ? guildResult.value : null,
    failures,
  };
}

async function registerSlash({ client, config = {}, definitions = [], logger = console }) {
  const { mode, guildIds } = resolveSlashScope(config);
  const cleanDefs = dedupeDefinitions(definitions);
  const guildDefs = cleanDefs.filter((def) => !isUserInstallDefinition(def)).map(stripGlobalOnlyFields);
  const userInstallDefs = cleanDefs.filter(isUserInstallDefinition);

  if (mode === "instant") {
    return registerInstant({ client, guildIds, cleanDefs, guildDefs, logger, config });
  }

  const tasks = [];

  if (mode === "guild") {
    for (const guildId of guildIds) {
      tasks.push({
        key: `guild:${guildId}`,
        run: () => setGuildCommands(client, guildId, guildDefs, logger),
      });
    }
    tasks.push({
      key: "global",
      run: () =>
        setGlobalCommands(
          client,
          userInstallDefs,
          logger,
          "solo user-install; evita duplicar los comandos de guild"
        ),
    });
  } else if (mode === "both") {
    logWarn(logger, "SLASH_SCOPE=both registra global y guild; en GUILD_ID apareceran duplicados", {
      guildIds,
    });
    tasks.push({
      key: "global",
      run: () => setGlobalCommands(client, cleanDefs, logger),
    });
    for (const guildId of guildIds) {
      tasks.push({
        key: `guild:${guildId}`,
        run: () => setGuildCommands(client, guildId, guildDefs, logger),
      });
    }
  } else {
    tasks.push({
      key: "global",
      run: () => setGlobalCommands(client, cleanDefs, logger),
    });
    for (const guildId of guildIds) {
      tasks.push({
        key: `guild:${guildId}`,
        run: () => setGuildCommands(client, guildId, [], logger),
      });
    }
  }

  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const failures = [];
  let succeeded = 0;

  settled.forEach((res, idx) => {
    const key = tasks[idx].key;
    if (res.status === "fulfilled") {
      succeeded += 1;
    } else {
      const error = res.reason;
      failures.push(key);
      if (mode === "global" && key.startsWith("guild:")) {
        logWarn(logger, "No se pudieron limpiar slash de guild; pueden duplicar los globales hasta borrarlos", {
          guild: key.slice(6),
          error: error && error.message ? error.message : String(error),
        });
      } else {
        logger.error("Fallo registro slash", { scope: key, error: error && error.message ? error.message : String(error) });
      }
    }
  });

  if (succeeded === 0 && tasks.length > 0) {
    throw new Error(`No se pudo registrar slash commands: ${failures.join(", ")}`);
  }

  logInfo(logger, `Registro slash completado (modo ${mode})`, {
    mode,
    guilds: guildIds,
    globalCount: mode === "guild" ? userInstallDefs.length : cleanDefs.length,
    failures: failures.length,
  });

  const guildResults = tasks
    .map((t, i) => (t.key.startsWith("guild:") && settled[i].status === "fulfilled" ? settled[i].value : null))
    .filter(Boolean);
  const globalIdx = tasks.findIndex((t) => t.key === "global");
  const globalResult = globalIdx >= 0 && settled[globalIdx].status === "fulfilled" ? settled[globalIdx].value : null;

  return {
    scope: mode,
    bridged: mode === "both",
    cleanupTimer: null,
    cleanup: async () => {},
    global: globalResult,
    guild: guildResults.length === 1 ? guildResults[0] : null,
    guilds: guildResults,
    failures,
  };
}

module.exports = {
  registerSlash,
  resolveSlashScope,
  dedupeDefinitions,
  definitionsMatch,
  isUserInstallDefinition,
  stripGlobalOnlyFields,
};
