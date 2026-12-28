const fs = require("fs");
const path = require("path");
const config = require("./config");

const GUILD_ARRAY_KEYS = [
  "warnings",
  "modlog",
  "notes",
  "audit",
  "backups",
  "tickets",
  "polls",
  "reminders",
  "tempRoles",
];

class JsonStore {
  constructor(options = {}) {
    this.dir = path.isAbsolute(options.dir || "data")
      ? options.dir || "data"
      : path.join(process.cwd(), options.dir || "data");
    this.file = path.join(this.dir, options.fileName || "db.json");
    this.data = {
      meta: { createdAt: Date.now(), updatedAt: Date.now() },
      guilds: {},
      users: {},
    };
    this._saveTimer = null;
    this._saveDelayMs = Math.max(100, Number(options.saveDelayMs) || 500);
    this.onAudit = null;
    this._ensureLoaded();
  }

  _ensureLoaded() {
    fs.mkdirSync(this.dir, { recursive: true });
    if (!fs.existsSync(this.file)) {
      this._writeNow();
      return;
    }
    try {
      const raw = fs.readFileSync(this.file, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        this.data = {
          meta: { createdAt: Date.now(), updatedAt: Date.now(), ...(parsed.meta || {}) },
          guilds: parsed.guilds && typeof parsed.guilds === "object" ? parsed.guilds : {},
          users: parsed.users && typeof parsed.users === "object" ? parsed.users : {},
        };
      }
    } catch (_) {
      const bad = `${this.file}.corrupt-${Date.now()}`;
      try {
        fs.copyFileSync(this.file, bad);
      } catch (_) {}
      this._writeNow();
    }
  }

  _writeNow() {
    this.data.meta = this.data.meta || {};
    this.data.meta.updatedAt = Date.now();
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), "utf8");
    fs.renameSync(tmp, this.file);
  }

  saveSoon() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      try {
        this._writeNow();
      } catch (_) {}
    }, this._saveDelayMs);
  }

  flush() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    this._writeNow();
  }

  _ensureGuild(guildId) {
    const id = String(guildId);
    if (!this.data.guilds[id]) {
      this.data.guilds[id] = {};
    }
    const g = this.data.guilds[id];
    for (const key of GUILD_ARRAY_KEYS) {
      if (!Array.isArray(g[key])) g[key] = [];
    }
    if (!g.automod || typeof g.automod !== "object") {
      g.automod = { enabled: false, keywords: [], maxMentions: 0 };
    }
    if (!Array.isArray(g.automod.keywords)) g.automod.keywords = [];
    if (g.reportChannelId === undefined) g.reportChannelId = "";
    if (!g.inviteTracker || typeof g.inviteTracker !== "object") {
      g.inviteTracker = { enabled: false, channelId: "", stats: {}, invited: {} };
    }
    const it = g.inviteTracker;
    if (typeof it.enabled !== "boolean") it.enabled = false;
    if (typeof it.channelId !== "string") it.channelId = it.channelId ? String(it.channelId) : "";
    if (!it.stats || typeof it.stats !== "object" || Array.isArray(it.stats)) it.stats = {};
    if (!it.invited || typeof it.invited !== "object" || Array.isArray(it.invited)) it.invited = {};
    return g;
  }

  _ensureUser(userId) {
    const id = String(userId);
    if (!this.data.users[id]) {
      this.data.users[id] = {
        cooldowns: {},
        rate: { windowStart: 0, count: 0 },
        lastSeenAt: Date.now(),
      };
    }
    const u = this.data.users[id];
    if (!u.cooldowns || typeof u.cooldowns !== "object") u.cooldowns = {};
    if (!u.rates || typeof u.rates !== "object") u.rates = {};
    if (!u.rate || typeof u.rate !== "object") u.rate = { windowStart: 0, count: 0 };
    return u;
  }

  getGuild(guildId) {
    return this._ensureGuild(guildId);
  }

  getReportChannel(guildId) {
    return this._ensureGuild(guildId).reportChannelId || null;
  }

  setReportChannel(guildId, channelId) {
    const g = this._ensureGuild(guildId);
    g.reportChannelId = channelId ? String(channelId) : "";
    this.saveSoon();
    return g.reportChannelId;
  }

  getAuditChannel() {
    return config.auditChannelId || null;
  }

  getUser(userId) {
    return this._ensureUser(userId);
  }

  addWarning(guildId, warning) {
    const g = this._ensureGuild(guildId);
    g.warnings.push(warning);
    this.saveSoon();
    return warning;
  }

  listWarnings(guildId, userId) {
    const g = this._ensureGuild(guildId);
    return g.warnings.filter((w) => w.userId === String(userId));
  }

  clearWarnings(guildId, userId) {
    const g = this._ensureGuild(guildId);
    const before = g.warnings.length;
    g.warnings = g.warnings.filter((w) => w.userId !== String(userId));
    const removed = before - g.warnings.length;
    if (removed > 0) this.saveSoon();
    return removed;
  }

  addModlog(guildId, entry) {
    const g = this._ensureGuild(guildId);
    g.modlog.push(entry);
    if (g.modlog.length > 500) g.modlog = g.modlog.slice(-500);
    this.saveSoon();
  }

  addAudit(guildId, entry) {
    const g = this._ensureGuild(guildId);
    const record = { ts: Date.now(), ...entry };
    g.audit.push(record);
    if (g.audit.length > 500) g.audit = g.audit.slice(-500);
    this.saveSoon();

    if (typeof this.onAudit === "function") {
      try {
        Promise.resolve(this.onAudit(guildId, record)).catch(() => null);
      } catch (_) {}
    }
  }

  addBackup(guildId, backup) {
    const g = this._ensureGuild(guildId);
    const entry = { id: `b_${Date.now()}`, ts: Date.now(), ...backup };
    g.backups.push(entry);
    if (g.backups.length > 10) g.backups = g.backups.slice(-10);
    this.saveSoon();
    return entry;
  }

  listBackups(guildId) {
    const g = this._ensureGuild(guildId);
    return g.backups.slice().reverse();
  }

  getBackup(guildId, id) {
    const g = this._ensureGuild(guildId);
    return g.backups.find((b) => b.id === id) || null;
  }

  getLatestBackup(guildId) {
    const g = this._ensureGuild(guildId);
    return g.backups.length ? g.backups[g.backups.length - 1] : null;
  }

  addTicket(guildId, ticket) {
    const g = this._ensureGuild(guildId);
    const entry = { id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, ...ticket };
    g.tickets.push(entry);
    this.saveSoon();
    return entry;
  }

  getTicket(guildId, channelId) {
    const g = this._ensureGuild(guildId);
    return g.tickets.find((t) => t.channelId === channelId) || null;
  }

  closeTicket(guildId, channelId, byUserId) {
    const g = this._ensureGuild(guildId);
    const ticket = g.tickets.find((t) => t.channelId === channelId);
    if (!ticket) return null;
    ticket.closed = true;
    ticket.closedAt = Date.now();
    ticket.closedBy = byUserId || null;
    this.saveSoon();
    return ticket;
  }

  listTickets(guildId, openOnly = true) {
    const g = this._ensureGuild(guildId);
    return openOnly ? g.tickets.filter((t) => !t.closed) : g.tickets;
  }

  addPoll(guildId, poll) {
    const g = this._ensureGuild(guildId);
    g.polls.push(poll);
    this.saveSoon();
    return poll;
  }

  getPoll(guildId, messageId) {
    const g = this._ensureGuild(guildId);
    return g.polls.find((p) => p.messageId === messageId) || null;
  }

  getPollById(guildId, id) {
    const g = this._ensureGuild(guildId);
    return g.polls.find((p) => p.id === id) || null;
  }

  votePoll(guildId, key, userId, option) {
    const poll = this.getPoll(guildId, key) || this.getPollById(guildId, key);
    if (!poll || poll.closed) return null;
    if (!poll.votes) poll.votes = {};
    poll.votes[String(userId)] = option;
    this.saveSoon();
    return poll;
  }

  closePoll(guildId, key) {
    const poll = this.getPoll(guildId, key) || this.getPollById(guildId, key);
    if (!poll) return null;
    poll.closed = true;
    poll.closedAt = Date.now();
    this.saveSoon();
    return poll;
  }

  addReminder(guildId, reminder) {
    const g = this._ensureGuild(guildId);
    g.reminders.push(reminder);
    this.saveSoon();
    return reminder;
  }

  dueReminders(now = Date.now()) {
    const due = [];
    for (const [guildId, guild] of Object.entries(this.data.guilds)) {
      for (const r of guild.reminders || []) {
        if (!r.done && Number(r.dueAt || 0) <= now) due.push({ guildId, reminder: r });
      }
    }
    return due;
  }

  markReminderDone(guildId, id) {
    const g = this._ensureGuild(guildId);
    const r = g.reminders.find((item) => item.id === id);
    if (!r) return false;
    r.done = true;
    r.doneAt = Date.now();
    this.saveSoon();
    return true;
  }

  addTempRole(guildId, entry) {
    const g = this._ensureGuild(guildId);
    g.tempRoles.push(entry);
    this.saveSoon();
    return entry;
  }

  dueTempRoles(now = Date.now()) {
    const due = [];
    for (const [guildId, guild] of Object.entries(this.data.guilds)) {
      for (const t of guild.tempRoles || []) {
        if (!t.done && Number(t.until || 0) <= now) due.push({ guildId, entry: t });
      }
    }
    return due;
  }

  markTempRoleDone(guildId, id) {
    const g = this._ensureGuild(guildId);
    const t = g.tempRoles.find((item) => item.id === id);
    if (!t) return false;
    t.done = true;
    t.doneAt = Date.now();
    this.saveSoon();
    return true;
  }

  getAutomod(guildId) {
    return this._ensureGuild(guildId).automod;
  }

  setAutomod(guildId, patch) {
    const g = this._ensureGuild(guildId);
    g.automod = { ...g.automod, ...(patch || {}) };
    if (!Array.isArray(g.automod.keywords)) g.automod.keywords = [];
    this.saveSoon();
    return g.automod;
  }

  getInviteTracker(guildId) {
    return this._ensureGuild(guildId).inviteTracker;
  }

  setInviteTracker(guildId, patch = {}) {
    const g = this._ensureGuild(guildId);
    const current = g.inviteTracker;
    if (patch.enabled !== undefined) current.enabled = Boolean(patch.enabled);
    if (patch.channelId !== undefined) {
      current.channelId = patch.channelId ? String(patch.channelId) : "";
    }
    current.updatedAt = Date.now();
    this.saveSoon();
    return current;
  }

  getInviteStats(guildId, userId) {
    const it = this._ensureGuild(guildId).inviteTracker;
    const entry = it.stats[String(userId)];
    const uses = Math.max(0, Number(entry && entry.uses) || 0);
    const leaves = Math.max(0, Number(entry && entry.leaves) || 0);
    return {
      userId: String(userId),
      uses,
      leaves,
      net: uses - leaves,
      tag: entry && entry.tag ? String(entry.tag) : null,
      updatedAt: entry && entry.updatedAt ? Number(entry.updatedAt) : null,
    };
  }

  getInvitedBy(guildId, memberId) {
    const it = this._ensureGuild(guildId).inviteTracker;
    return it.invited[String(memberId)] || null;
  }

  recordInviteJoin(guildId, entry = {}, now = Date.now()) {
    const MAX_TRACKED_INVITED = 10000;
    const it = this._ensureGuild(guildId).inviteTracker;
    const memberId = String(entry.memberId || "");
    if (!memberId) return null;

    const inviterId = entry.inviterId ? String(entry.inviterId) : null;
    const ts = Number(entry.ts) || now;
    const record = {
      memberId,
      inviterId,
      code: entry.code ? String(entry.code) : null,
      uses: entry.uses !== undefined && entry.uses !== null ? Number(entry.uses) : null,
      reason: entry.reason || (inviterId ? "invite" : "unknown"),
      ts,
      left: false,
      leftAt: null,
    };
    it.invited[memberId] = record;

    if (inviterId) {
      const prev = it.stats[inviterId] || { uses: 0, leaves: 0 };
      const uses = Math.max(0, Number(prev.uses) || 0) + 1;
      const leaves = Math.max(0, Number(prev.leaves) || 0);
      it.stats[inviterId] = {
        uses,
        leaves,
        tag: entry.inviterTag ? String(entry.inviterTag) : prev.tag || null,
        updatedAt: ts,
      };
    }

    const keys = Object.keys(it.invited);
    if (keys.length > MAX_TRACKED_INVITED) {
      const sorted = keys
        .map((k) => it.invited[k])
        .sort((a, b) => {
          if (Boolean(a.left) !== Boolean(b.left)) return a.left ? -1 : 1;
          return Number(a.ts || 0) - Number(b.ts || 0);
        });
      const removeCount = keys.length - MAX_TRACKED_INVITED;
      for (let i = 0; i < removeCount; i++) {
        delete it.invited[sorted[i].memberId];
      }
    }

    this.saveSoon();
    const stats = inviterId ? this.getInviteStats(guildId, inviterId) : null;
    return { record, stats };
  }

  recordInviteLeave(guildId, memberId, now = Date.now()) {
    const it = this._ensureGuild(guildId).inviteTracker;
    const record = it.invited[String(memberId)];
    const ts = Number(now) || Date.now();
    if (!record) {
      return { record: null, stats: null, counted: false };
    }
    if (record.left) {
      const stats = record.inviterId ? this.getInviteStats(guildId, record.inviterId) : null;
      return { record, stats, counted: false };
    }
    record.left = true;
    record.leftAt = ts;

    let stats = null;
    if (record.inviterId) {
      const prev = it.stats[record.inviterId] || { uses: 0, leaves: 0 };
      it.stats[record.inviterId] = {
        ...prev,
        uses: Math.max(0, Number(prev.uses) || 0),
        leaves: Math.max(0, Number(prev.leaves) || 0) + 1,
        updatedAt: ts,
      };
      stats = this.getInviteStats(guildId, record.inviterId);
    }
    this.saveSoon();
    return { record, stats, counted: true };
  }

  getInviteLeaderboard(guildId, limit = 10) {
    const it = this._ensureGuild(guildId).inviteTracker;
    const max = Math.max(1, Math.min(50, Number(limit) || 10));
    return Object.entries(it.stats)
      .map(([userId, entry]) => {
        const uses = Math.max(0, Number(entry && entry.uses) || 0);
        const leaves = Math.max(0, Number(entry && entry.leaves) || 0);
        return { userId, uses, leaves, net: uses - leaves, tag: entry && entry.tag ? entry.tag : null };
      })
      .filter((row) => row.uses > 0)
      .sort((a, b) => b.net - a.net || b.uses - a.uses)
      .slice(0, max);
  }

  resetInviteTracker(guildId) {
    const it = this._ensureGuild(guildId).inviteTracker;
    it.stats = {};
    it.invited = {};
    it.updatedAt = Date.now();
    this.saveSoon();
    return it;
  }

  getCooldown(userId, key) {
    const u = this._ensureUser(userId);
    return Number(u.cooldowns[key] || 0);
  }

  setCooldown(userId, key, untilTs) {
    const u = this._ensureUser(userId);
    u.cooldowns[key] = Number(untilTs) || 0;
    u.lastSeenAt = Date.now();
    this.saveSoon();
  }

  hitRateLimit(userId, windowMs, maxHits, now = Date.now(), bucket = "default") {
    const u = this._ensureUser(userId);
    if (!u.rates || typeof u.rates !== "object") u.rates = {};
    const rate = u.rates[bucket] || (bucket === "default" ? u.rate : null) || { windowStart: 0, count: 0 };
    if (!rate.windowStart || now - rate.windowStart >= windowMs) {
      rate.windowStart = now;
      rate.count = 0;
    }
    rate.count += 1;
    u.rates[bucket] = rate;
    if (bucket === "default") u.rate = rate;
    u.lastSeenAt = now;
    this.saveSoon();
    const remaining = Math.max(0, maxHits - rate.count);
    const resetInMs = Math.max(0, windowMs - (now - rate.windowStart));
    return {
      allowed: rate.count <= maxHits,
      count: rate.count,
      remaining,
      resetInMs,
    };
  }

  cleanup(retentionMs, now = Date.now()) {
    const cutoff = now - retentionMs;
    let changed = false;

    for (const [guildId, guild] of Object.entries(this.data.guilds)) {
      if (!guild || typeof guild !== "object") {
        delete this.data.guilds[guildId];
        changed = true;
        continue;
      }

      for (const key of GUILD_ARRAY_KEYS) {
        if (!Array.isArray(guild[key])) {
          guild[key] = [];
          changed = true;
          continue;
        }
        const before = guild[key].length;
        guild[key] = guild[key].filter((item) => {
          const rawTs = item && (item.ts || item.createdAt || item.at || 0);
          const ts = Number(rawTs);
          if (!ts) return true;
          if (key === "reminders" || key === "tempRoles") {
            return ts >= cutoff || !item.done;
          }
          return ts >= cutoff;
        });
        if (guild[key].length !== before) changed = true;
      }

      if (!guild.automod || typeof guild.automod !== "object") {
        guild.automod = { enabled: false, keywords: [], maxMentions: 0 };
        changed = true;
      }

      if (guild.inviteTracker && typeof guild.inviteTracker === "object" && guild.inviteTracker.invited) {
        const cutoff30d = now - Math.max(retentionMs, 30 * 24 * 60 * 60 * 1000);
        for (const [memberId, record] of Object.entries(guild.inviteTracker.invited)) {
          if (record && record.left && Number(record.leftAt || record.ts || 0) < cutoff30d) {
            delete guild.inviteTracker.invited[memberId];
            changed = true;
          }
        }
      }

      const empty = GUILD_ARRAY_KEYS.every(
        (key) => Array.isArray(guild[key]) && guild[key].length === 0
      );
      const automodConfigured =
        guild.automod &&
        (guild.automod.enabled || (Array.isArray(guild.automod.keywords) && guild.automod.keywords.length > 0));
      const channelsConfigured = Boolean(guild.reportChannelId);
      const it = guild.inviteTracker;
      const inviteTrackerConfigured = Boolean(
        it &&
          typeof it === "object" &&
          (it.enabled ||
            it.channelId ||
            (it.stats && Object.keys(it.stats).length > 0) ||
            (it.invited && Object.keys(it.invited).length > 0))
      );
      if (empty && !automodConfigured && !channelsConfigured && !inviteTrackerConfigured) {
        delete this.data.guilds[guildId];
        changed = true;
      }
    }

    for (const [userId, user] of Object.entries(this.data.users)) {
      if (!user || typeof user !== "object") {
        delete this.data.users[userId];
        changed = true;
        continue;
      }
      const lastSeenAt = Number(user.lastSeenAt || 0);
      if (user.cooldowns && typeof user.cooldowns === "object") {
        for (const [k, until] of Object.entries(user.cooldowns)) {
          if (Number(until) <= now) {
            delete user.cooldowns[k];
            changed = true;
          }
        }
      }
      const rate = user.rate && typeof user.rate === "object" ? user.rate : null;
      let rateFresh = rate && Number(rate.windowStart || 0) >= cutoff;
      if (user.rates && typeof user.rates === "object") {
        for (const [bucket, value] of Object.entries(user.rates)) {
          if (!value || Number(value.windowStart || 0) < cutoff) {
            delete user.rates[bucket];
            changed = true;
          } else {
            rateFresh = true;
          }
        }
        if (Object.keys(user.rates).length === 0) delete user.rates;
      }
      const cooldownsLeft = user.cooldowns && Object.keys(user.cooldowns).length > 0;
      if (!rateFresh && !cooldownsLeft && (!lastSeenAt || lastSeenAt < cutoff)) {
        delete this.data.users[userId];
        changed = true;
      }
    }

    if (changed) this.saveSoon();
    return changed;
  }

  stats() {
    const result = {
      guilds: Object.keys(this.data.guilds).length,
      users: Object.keys(this.data.users).length,
    };
    for (const key of GUILD_ARRAY_KEYS) result[key] = 0;
    for (const guild of Object.values(this.data.guilds)) {
      for (const key of GUILD_ARRAY_KEYS) {
        result[key] += Array.isArray(guild[key]) ? guild[key].length : 0;
      }
    }
    result.warnings = result.warnings || 0;
    result.modlog = result.modlog || 0;
    result.audit = result.audit || 0;
    return result;
  }
}

module.exports = { JsonStore };
