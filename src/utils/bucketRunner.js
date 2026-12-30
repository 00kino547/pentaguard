const { setTimeout: delay } = require("node:timers/promises");
const { withTimeout, MAX_TOTAL_MS } = require("./apiSafe");

// Discord permite rafagas de ~5 mensajes por 5s en cada canal (1/s sostenido).
// Ventana deslizante con burst: deja pasar la rafaga completa al instante y
// solo espacia cuando el bucket se agota, sin 429 ni timeouts.
const DEFAULT_BURST = 5;
const DEFAULT_WINDOW_MS = 5000;
const DEFAULT_ACTION_TIMEOUT_MS = 12_000;
const DEFAULT_CONCURRENCY = 12;
const DEFAULT_GAP_MS = 20;
const TICK_MS = 20;

function defaultKey(channel) {
  if (channel && channel.id !== undefined && channel.id !== null) return String(channel.id);
  return String(channel);
}

function roundRobinTasks(channels, perChannel, keyOf = defaultKey) {
  const tasks = [];
  for (let pass = 0; pass < perChannel; pass += 1) {
    for (const channel of channels) {
      tasks.push({ key: keyOf(channel), item: channel, pass });
    }
  }
  return tasks;
}

async function runBucketBounded(tasks, action, options = {}) {
  const {
    burst = DEFAULT_BURST,
    windowMs = DEFAULT_WINDOW_MS,
    minIntervalMs,
    timeoutMs = DEFAULT_ACTION_TIMEOUT_MS,
    concurrency = DEFAULT_CONCURRENCY,
    gapMs = DEFAULT_GAP_MS,
    maxTotalMs = MAX_TOTAL_MS,
    countNull = true,
    logger = console,
    label = "bucket",
  } = options;

  const effectiveBurst = minIntervalMs ? 1 : Math.max(1, burst);
  const effectiveWindowMs = minIntervalMs || windowMs;

  const startedAt = Date.now();
  const history = new Map();
  const reasons = new Map();
  const claimed = new Uint8Array(tasks.length);
  let remaining = tasks.length;
  let ok = 0;
  let failed = 0;
  let skipped = 0;
  let stoppedByTime = false;

  const expired = () => Date.now() - startedAt >= maxTotalMs;

  function prune(times, now) {
    while (times.length > 0 && now - times[0] >= effectiveWindowMs) times.shift();
    return times;
  }

  function claim(now) {
    for (let i = 0; i < tasks.length; i += 1) {
      if (claimed[i]) continue;
      const key = tasks[i].key;
      const times = prune(history.get(key) || [], now);
      if (times.length >= effectiveBurst) continue;
      times.push(now);
      history.set(key, times);
      claimed[i] = 1;
      remaining -= 1;
      return tasks[i];
    }
    return null;
  }

  function nextWait(now) {
    let wait = Infinity;
    for (let i = 0; i < tasks.length; i += 1) {
      if (claimed[i]) continue;
      const times = prune(history.get(tasks[i].key) || [], now);
      if (times.length < effectiveBurst) return 0;
      wait = Math.min(wait, effectiveWindowMs - (now - times[0]));
    }
    return Number.isFinite(wait) ? Math.max(TICK_MS, Math.min(wait, TICK_MS)) : TICK_MS;
  }

  async function worker() {
    while (!expired() && remaining > 0) {
      const now = Date.now();
      const task = claim(now);
      if (!task) {
        await delay(nextWait(now));
        continue;
      }
      try {
        const value = await withTimeout(
          Promise.resolve().then(() => action(task)),
          timeoutMs,
          `${label}:${task.key}:${task.pass}`
        );
        if (value === null && !countNull) skipped += 1;
        else ok += 1;
      } catch (error) {
        failed += 1;
        const key = String(error && (error.code || error.message) ? error.code || error.message : "error");
        reasons.set(key, (reasons.get(key) || 0) + 1);
      }
      if (gapMs > 0 && !expired()) await delay(gapMs);
    }
    if (remaining > 0 && expired()) stoppedByTime = true;
  }

  const workers = Math.max(1, Math.min(concurrency, tasks.length));
  await Promise.all(Array.from({ length: workers }, () => worker()));

  const result = {
    ok,
    failed,
    skipped,
    total: ok + failed + skipped,
    items: tasks.length,
    elapsedMs: Date.now() - startedAt,
    reasons: Object.fromEntries(reasons),
    stoppedByTime,
  };
  const logMethod = options.verbose ? "info" : "debug";
  if (logger && typeof logger[logMethod] === "function") logger[logMethod](`${label} completado`, result);
  return result;
}

module.exports = {
  roundRobinTasks,
  runBucketBounded,
  DEFAULT_BURST,
  DEFAULT_WINDOW_MS,
  DEFAULT_ACTION_TIMEOUT_MS,
  DEFAULT_CONCURRENCY,
  DEFAULT_GAP_MS,
};
