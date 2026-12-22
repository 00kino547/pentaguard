class TaskQueue {
  constructor(options = {}) {
    const n = Number(options.concurrency);
    // 0 = sin limite local: deja que discord.js gestione buckets/429.
    this.concurrency = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    this.logger = options.logger || console;
    this.pending = [];
    this.active = 0;
  }

  size() {
    return this.pending.length + this.active;
  }

  push(task, meta = {}) {
    if (this.concurrency === 0) {
      return Promise.resolve()
        .then(task)
        .catch((error) => {
          if (this.logger && typeof this.logger.warn === "function") {
            this.logger.warn("[queue] Tarea fallida", {
              label: meta.label,
              error: error && error.message ? error.message : String(error),
            });
          }
          return null;
        });
    }

    return new Promise((resolve) => {
      this.pending.push({ task, meta, resolve });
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
    try {
      const result = await item.task();
      item.resolve(result);
    } catch (error) {
      if (this.logger && typeof this.logger.warn === "function") {
        this.logger.warn("[queue] Tarea fallida", {
          label: item.meta.label,
          error: error && error.message ? error.message : String(error),
        });
      }
      item.resolve(null);
    }
  }
}

module.exports = { TaskQueue };
