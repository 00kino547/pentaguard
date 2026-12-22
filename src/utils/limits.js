function createCooldownManager(store) {
  return {
    check(userId, commandName, cooldownMs, now = Date.now()) {
      if (!cooldownMs || cooldownMs <= 0) return { ok: true, remainingMs: 0 };
      const key = `cmd:${commandName}`;
      const until = store.getCooldown(userId, key);
      if (until > now) return { ok: false, remainingMs: until - now };
      store.setCooldown(userId, key, now + cooldownMs);
      return { ok: true, remainingMs: 0 };
    },
  };
}

function createRateLimiter(store, options = {}) {
  const windowMs = Math.max(1000, Number(options.windowMs) || 10000);
  const max = Math.max(1, Number(options.max) || 8);
  return {
    check(userId, now = Date.now()) {
      return store.hitRateLimit(userId, windowMs, max, now);
    },
    windowMs,
    max,
  };
}

module.exports = { createCooldownManager, createRateLimiter };
