function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitError(error) {
  if (!error) return false;
  const status = error.httpStatus || error.status || error.code;
  const msg = String(error.message || "").toLowerCase();
  return status === 429 || msg.includes("rate limit") || msg.includes("429");
}

function retryAfterMs(error) {
  if (!error) return 1000;
  if (typeof error.retry_after === "number") return Math.ceil(error.retry_after * 1000) + 250;
  if (typeof error.retryAfter === "number") return Math.ceil(error.retryAfter) + 250;
  if (error.path && error.method && error.message && /retry after/i.test(error.message)) return 1500;
  return 1000;
}

class TaskQueue {
  constructor(options = {}) {
    this.concurrency = Math.max(1, Number(options.concurrency) || 2);
    this.minIntervalMs = Math.max(0, Number(options.minIntervalMs) || 0);
    this.maxRetries = Math.max(0, Number(options.maxRetries) || 3);
    this.logger = options.logger || console;
    this.pending = [];
    this.active = 0;
    this.lastRunAt = 0;
  }

  size() {
    return this.pending.length + this.active;
  }

  push(task, meta = {}) {
    return new Promise((resolve, reject) => {
      this.pending.push({ task, meta, resolve, reject, attempt: 0 });
      this._drain();
    });
  }

  async _drain() {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const item = this.pending.shift();
      this.active += 1;
      this._run(item).finally(() => {
        this.active -= 1;
        this._drain();
      });
    }
  }

  async _run(item) {
    if (this.minIntervalMs > 0) {
      const wait = Math.max(0, this.lastRunAt + this.minIntervalMs - Date.now());
      if (wait > 0) await sleep(wait);
      this.lastRunAt = Date.now();
    }

    try {
      const result = await item.task();
      item.resolve(result);
    } catch (error) {
      if (isRateLimitError(error) && item.attempt < this.maxRetries) {
        item.attempt += 1;
        const delay = retryAfterMs(error);
        if (this.logger && typeof this.logger.warn === "function") {
          this.logger.warn(`[queue] Rate limit, reintentando en ${delay}ms`, {
            label: item.meta.label,
            attempt: item.attempt,
          });
        }
        await sleep(delay);
        this.pending.unshift(item);
      } else {
        if (this.logger && typeof this.logger.error === "function") {
          this.logger.error(`[queue] Tarea fallida`, {
            label: item.meta.label,
            error: error && error.message ? error.message : String(error),
          });
        }
        item.resolve(null);
      }
    }
  }
}

module.exports = { TaskQueue, sleep };
