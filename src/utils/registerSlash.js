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

async function registerGlobal({ client, definitions, logger }) {
  const result = await client.application.commands.set(definitions);
  logger.info(`Slash commands registrados (${result.size})`, {
    scope: "global",
    note: "propagacion global puede tardar; registro por guild es instantaneo",
  });
  return result;
}

async function registerGuild({ client, config, definitions, logger }) {
  const guildId = config.guildId;
  if (!guildId) {
    logger.info("Registro slash por guild omitido", { reason: "GUILD_ID vacio" });
    return null;
  }

  const guild = await client.guilds.fetch(guildId).catch(() => null);
  if (!guild) {
    logger.warn("No se encontro el guild para registro slash", { guild: guildId });
    return null;
  }

  const guildDefinitions = definitions.filter((def) => !isUserInstallDefinition(def));
  if (guildDefinitions.length === 0) {
    logger.info("Registro slash por guild omitido", { reason: "solo comandos globales/user-install" });
    return null;
  }

  const result = await guild.commands.set(guildDefinitions.map(stripGlobalOnlyFields));
  logger.info(`Slash commands registrados (${result.size})`, { scope: `guild:${guildId}` });
  return result;
}

async function registerSlash({ client, config, definitions, logger }) {
  const globalDefinitions = definitions;
  const tasks = [
    { scope: "global", run: () => registerGlobal({ client, definitions: globalDefinitions, logger }) },
    { scope: "guild", run: () => registerGuild({ client, config, definitions, logger }) },
  ];

  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const failures = [];

  settled.forEach((result, index) => {
    if (result.status === "rejected") {
      const scope = tasks[index].scope;
      const error = result.reason;
      logger.error("Fallo registro slash", {
        scope,
        error: error && error.message ? error.message : String(error),
      });
      failures.push(scope);
    }
  });

  if (failures.length === tasks.length) {
    throw new Error(`No se pudo registrar slash commands: ${failures.join(", ")}`);
  }

  return {
    global: settled[0].status === "fulfilled" ? settled[0].value : null,
    guild: settled[1].status === "fulfilled" ? settled[1].value : null,
    failures,
  };
}

module.exports = { registerSlash, isUserInstallDefinition, stripGlobalOnlyFields };
