const { setTimeout: delay } = require("node:timers/promises");

const FETCH_TIMEOUT_MS = 15000;
const MEMBERS_FETCH_TIMEOUT_MS = 60000;
// 12s deja margen a discord.js para esperar retry_after de un 429 antes de abortar.
const ACTION_TIMEOUT_MS = 12_000;
const GAP_MS = 20;
const CONCURRENCY = 8;
const MAX_TOTAL_MS = 180_000;

const fetchLocks = new Map();

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`Timeout en ${label}`);
      error.code = "ETIMEDOUT";
      reject(error);
    }, ms);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
}

function cachedFetch(key, loader, timeoutMs = FETCH_TIMEOUT_MS) {
  if (fetchLocks.has(key)) return fetchLocks.get(key);
  const task = withTimeout(Promise.resolve().then(loader), timeoutMs, key).finally(() => {
    fetchLocks.delete(key);
  });
  fetchLocks.set(key, task);
  return task;
}

function getMembers(guild, options = {}) {
  const {
    force = false,
    timeoutMs = MEMBERS_FETCH_TIMEOUT_MS,
    logger = console,
    allowPartial = true,
  } = options;
  if (!guild || !guild.members) return Promise.resolve([]);

  const cache = guild.members.cache;
  const cached = cache ? Array.from(cache.values()) : [];
  const expected = Number(guild.memberCount) || 0;
  const cacheLooksComplete =
    !force && cached.length > 0 && (expected === 0 || cached.length >= expected);

  // No confiar en cache parcial: dmall/massnick deben alcanzar a todos.
  if (cacheLooksComplete) return Promise.resolve(cached);

  return cachedFetch(`members:${guild.id}`, () => guild.members.fetch(), timeoutMs).then(
    (collection) => {
      const values = Array.from(collection.values());
      if (values.length > 0) return values;
      return allowPartial ? cached : [];
    },
    (error) => {
      if (logger && typeof logger.warn === "function") {
        logger.warn(`[apiSafe] no se pudieron obtener miembros de ${guild.id}`, {
          error: error.message,
          cached: cached.length,
          expected,
        });
      }
      return allowPartial ? cached : [];
    }
  );
}

function getMember(guild, id, options = {}) {
  const { force = false, timeoutMs = FETCH_TIMEOUT_MS, logger = console } = options;
  if (!guild || !guild.members || !id) return Promise.resolve(null);

  if (!force && guild.members.cache) {
    const cached = guild.members.cache.get(String(id));
    if (cached && !cached.partial) return Promise.resolve(cached);
  }

  return cachedFetch(`member:${guild.id}:${id}`, () => guild.members.fetch(id), timeoutMs)
    .then((fetched) => {
      if (!fetched || (typeof fetched.size === "number" && fetched.size === 0)) return null;
      return fetched;
    })
    .catch((error) => {
      const notMember = Number(error && error.code) === 10007 || /Unknown Member/i.test(String(error && error.message));
      const level = notMember ? "debug" : "warn";
      if (logger && typeof logger[level] === "function") {
        logger[level](`[apiSafe] no se pudo obtener miembro ${id}`, { error: error.message });
      }
      return null;
    });
}

function getUser(client, id, options = {}) {
  const { force = false, timeoutMs = FETCH_TIMEOUT_MS, logger = console } = options;
  if (!client || !client.users || !id) return Promise.resolve(null);

  if (!force && client.users.cache) {
    const cached = client.users.cache.get(String(id));
    if (cached && !cached.partial) return Promise.resolve(cached);
  }

  return cachedFetch(`user:${id}`, () => client.users.fetch(id), timeoutMs).catch((error) => {
    if (logger && typeof logger.warn === "function") {
      logger.warn(`[apiSafe] no se pudo obtener usuario ${id}`, { error: error.message });
    }
    return null;
  });
}

async function runBounded(items, action, options = {}) {
  const {
    concurrency = CONCURRENCY,
    gapMs = GAP_MS,
    timeoutMs = ACTION_TIMEOUT_MS,
    maxTotalMs = MAX_TOTAL_MS,
    logger = console,
    label = "bulk",
  } = options;

  const list = Array.from(items);
  const startedAt = Date.now();
  const reasons = new Map();
  let ok = 0;
  let failed = 0;
  let cursor = 0;
  let stoppedByTime = false;

  const expired = () => Date.now() - startedAt >= maxTotalMs;

  async function worker() {
    while (!expired()) {
      const index = cursor;
      cursor += 1;
      if (index >= list.length) return;

      try {
        await withTimeout(
          Promise.resolve().then(() => action(list[index], index)),
          timeoutMs,
          `${label}:${index}`
        );
        ok += 1;
      } catch (error) {
        failed += 1;
        const key = String(error && (error.code || error.message) ? error.code || error.message : "error");
        reasons.set(key, (reasons.get(key) || 0) + 1);
      }

      if (gapMs > 0 && !expired()) await delay(gapMs);
    }
    if (expired()) stoppedByTime = true;
  }

  const workers = Math.max(1, Math.min(concurrency, list.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));

  const result = {
    ok,
    failed,
    total: ok + failed,
    items: list.length,
    elapsedMs: Date.now() - startedAt,
    reasons: Object.fromEntries(reasons),
    stoppedByTime,
  };
  const logMethod = options.verbose ? "info" : "debug";
  if (logger && typeof logger[logMethod] === "function") logger[logMethod](`${label} completado`, result);
  return result;
}

async function safeRun(action, options = {}) {
  const { timeoutMs = ACTION_TIMEOUT_MS, logger = console, label = "accion" } = options;
  try {
    return await withTimeout(Promise.resolve().then(action), timeoutMs, label);
  } catch (error) {
    if (logger && typeof logger.warn === "function") {
      logger.warn(`[apiSafe] ${label} fallo`, { error: error.message });
    }
    return null;
  }
}

module.exports = {
  withTimeout,
  cachedFetch,
  getMembers,
  getMember,
  getUser,
  runBounded,
  safeRun,
  FETCH_TIMEOUT_MS,
  ACTION_TIMEOUT_MS,
  GAP_MS,
  CONCURRENCY,
  MAX_TOTAL_MS,
};
