const { EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const { safeRun } = require("./apiSafe");
const visuals = require("./visuals");

function brandEmbed(embed) {
  const icon = visuals.safeUrl(visuals.BRAND.iconUrl);
  const banner = visuals.safeUrl(visuals.BRAND.bannerUrl);
  const prevFooter = embed.data && embed.data.footer && embed.data.footer.text ? embed.data.footer.text : "";
  const footerText = [prevFooter, visuals.BRAND.footer, visuals.versionText()].filter(Boolean).join(" · ");
  embed
    .setAuthor({ name: visuals.BRAND.name, iconURL: icon || undefined })
    .setFooter({ text: visuals.truncate(footerText, 2048), iconURL: icon || undefined });
  if (icon && !(embed.data && embed.data.thumbnail)) embed.setThumbnail(icon);
  if (banner) embed.setImage(banner);
  return embed;
}

const COLD_BASELINE_DELAY_MS = 1200;
const FETCH_TIMEOUT_MS = 12_000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${totalSec}s`;
}

function normalizeInvite(invite) {
  if (!invite || !invite.code) return null;
  const inviter = invite.inviter || null;
  const inviterId = inviter
    ? String(inviter.id)
    : invite.inviterId
      ? String(invite.inviterId)
      : null;
  const inviterTag = inviter
    ? String(inviter.tag || inviter.username || inviterId || "")
    : null;
  const channel = invite.channel || null;
  return {
    code: String(invite.code),
    uses: Math.max(0, Number(invite.uses) || 0),
    inviterId,
    inviterTag,
    channelId: channel ? String(channel.id) : invite.channelId ? String(invite.channelId) : null,
  };
}

function toMap(collectionOrMap) {
  const map = new Map();
  if (!collectionOrMap) return map;
  const values =
    typeof collectionOrMap.values === "function"
      ? Array.from(collectionOrMap.values())
      : Array.isArray(collectionOrMap)
        ? collectionOrMap
        : [];
  for (const item of values) {
    const normalized = normalizeInvite(item);
    if (normalized) map.set(normalized.code, normalized);
  }
  return map;
}

function diffInviteMaps(beforeMap, afterMap) {
  const changes = [];
  if (!afterMap) return changes;
  for (const [code, after] of afterMap.entries()) {
    const prevUses = beforeMap && beforeMap.has(code) ? beforeMap.get(code).uses : 0;
    const delta = after.uses - prevUses;
    if (delta > 0) {
      changes.push({ code, delta, entry: after });
    }
  }
  changes.sort((a, b) => b.delta - a.delta);
  return changes;
}

function canBotFetchInvites(guild) {
  if (!guild || !guild.invites || typeof guild.invites.fetch !== "function") {
    return { ok: false, reason: "invites API no disponible" };
  }
  const me = guild.members ? guild.members.me : null;
  if (me && me.permissions && typeof me.permissions.has === "function") {
    if (!me.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return { ok: false, reason: "bot sin permiso ManageGuild (Gestionar servidor) para leer invites" };
    }
  }
  return { ok: true, reason: null };
}

function sourceLabel(reason, code) {
  if (reason === "vanity") return `Vanity URL (\`${code}\`)`;
  if (code) return `\`${code}\``;
  return "Desconocido (vanity, invite temporal agotado o sin permiso de lectura)";
}

function buildJoinLogEmbed({ member, attribution, inviterStats }) {
  const tag = member.user ? member.user.tag || member.user.username : member.id;
  const embed = new EmbedBuilder()
    .setTitle("Miembro entró al servidor")
    .setColor(0x2ecc71)
    .setDescription(`${member} (${tag})`)
    .addFields(
      {
        name: "Invite usado",
        value: sourceLabel(attribution.reason, attribution.code),
        inline: true,
      },
      {
        name: "Invitado por",
        value: attribution.inviterId
          ? `<@${attribution.inviterId}> (${attribution.inviterTag || attribution.inviterId})`
          : "Desconocido",
        inline: true,
      },
      {
        name: "Usos del inviter",
        value: inviterStats
          ? `${inviterStats.uses} usos · ${inviterStats.net} netos (${inviterStats.leaves} bajas)`
          : attribution.uses !== null && attribution.uses !== undefined
            ? `Código con ${attribution.uses} usos`
            : "N/A",
        inline: false,
      }
    )
    .setTimestamp(new Date());

  if (member.id) embed.setFooter({ text: `ID: ${member.id}` });
  return brandEmbed(embed);
}

function buildLeaveLogEmbed({ member, record, inviterStats }) {
  const user = member.user || {};
  const tag = user.tag || user.username || member.id;
  const joinedAt = record ? Number(record.ts || 0) : 0;
  const stayMs = joinedAt > 0 ? Date.now() - joinedAt : member.joinedTimestamp ? Date.now() - member.joinedTimestamp : 0;

  const embed = new EmbedBuilder()
    .setTitle("Miembro salió del servidor")
    .setColor(0xe74c3c)
    .setDescription(`${tag} (${member.id})`)
    .addFields(
      {
        name: "Invitado por",
        value: record && record.inviterId
          ? `<@${record.inviterId}>`
          : record
            ? sourceLabel(record.reason, record.code)
            : "Sin registro (entró antes de activar el tracker)",
        inline: true,
      },
      {
        name: "Invite",
        value: record && record.code ? `\`${record.code}\`` : "Desconocido",
        inline: true,
      },
      {
        name: "Estuvo en el servidor",
        value: stayMs > 0 ? formatDuration(stayMs) : "Desconocido",
        inline: true,
      }
    )
    .setTimestamp(new Date());

  if (inviterStats) {
    embed.addFields({
      name: "Usos del inviter",
      value: `${inviterStats.uses} usos · ${inviterStats.net} netos (${inviterStats.leaves} bajas)`,
      inline: false,
    });
  }
  return brandEmbed(embed);
}

function buildInvitesEmbed({ user, stats, invitedBy, enabled }) {
  const tag = user.tag || user.username || user.id;
  const embed = new EmbedBuilder()
    .setTitle(`Invitaciones de ${tag}`)
    .setColor(0x3498db)
    .addFields(
      { name: "Usos", value: String(stats.uses), inline: true },
      { name: "Bajas", value: String(stats.leaves), inline: true },
      { name: "Netas", value: String(stats.net), inline: true },
      {
        name: "Invitado por",
        value: invitedBy
          ? invitedBy.inviterId
            ? `<@${invitedBy.inviterId}> (${invitedBy.reason === "vanity" ? "vanity" : `código \`${invitedBy.code || "?"}\``})${invitedBy.left ? " · ya salió" : ""}`
            : `${sourceLabel(invitedBy.reason, invitedBy.code)}${invitedBy.left ? " · ya salió" : ""}`
          : "Sin registro (entró antes de activar el tracker o no se pudo identificar)",
        inline: false,
      }
    )
    .setFooter({
      text: enabled
        ? `ID: ${user.id} · Invite tracker activo`
        : `ID: ${user.id} · Invite tracker desactivado en este servidor`,
    })
    .setTimestamp(new Date());
  return brandEmbed(embed);
}

function buildLeaderboardEmbed(guild, rows) {
  const lines = rows.map((row, i) => {
    const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `**${i + 1}.**`;
    return `${medal} <@${row.userId}> — **${row.net}** netas (${row.uses} usos, ${row.leaves} bajas)`;
  });
  return new EmbedBuilder()
    .setTitle(`Top invitadores — ${guild.name || guild.id}`)
    .setColor(0xf1c40f)
    .setDescription(lines.length ? lines.join("\n") : "Aún no hay invitaciones registradas.")
    .setTimestamp(new Date());
  return brandEmbed(embed);
}

function createInviteTracker(options = {}) {
  const store = options.store;
  const logger = options.logger || console;
  const coldDelayMs =
    options.coldDelayMs !== undefined ? Math.max(0, Number(options.coldDelayMs) || 0) : COLD_BASELINE_DELAY_MS;
  const customFetch = options.fetchInvites || null;
  const sendLog = options.sendLog || ((channel, payload) =>
    safeRun(() => channel.send(payload), { logger, label: "inviteTracker:log", timeoutMs: FETCH_TIMEOUT_MS }));

  const cache = new Map(); // guildId -> Map(code -> invite entry)
  const inflightSync = new Map(); // guildId -> Promise<Map|null>
  const guildLocks = new Map(); // guildId -> Promise (cola serializada por guild)
  const lastPermWarn = new Map(); // guildId -> ts

  async function fetchMap(guild) {
    if (!guild || !guild.id) return null;
    const perm = canBotFetchInvites(guild);
    if (!perm.ok && !customFetch) {
      const last = Number(lastPermWarn.get(guild.id) || 0);
      if (Date.now() - last > 10 * 60 * 1000) {
        lastPermWarn.set(guild.id, Date.now());
        if (logger && typeof logger.warn === "function") {
          logger.warn(`[inviteTracker] ${perm.reason}`, { guild: guild.id });
        }
      }
      return null;
    }

    if (customFetch) {
      try {
        const result = await customFetch(guild);
        if (!result) return null;
        return toMap(result);
      } catch (error) {
        if (logger && typeof logger.warn === "function") {
          logger.warn("[inviteTracker] fetchInvites custom fallo", { guild: guild.id, error: error.message });
        }
        return null;
      }
    }

    const fetched = await safeRun(() => guild.invites.fetch(), {
      logger,
      label: "inviteTracker:invites.fetch",
      timeoutMs: FETCH_TIMEOUT_MS,
    });
    if (!fetched) return null;
    return toMap(fetched);
  }

  async function syncGuild(guild) {
    if (!guild || !guild.id) return null;
    const gid = String(guild.id);
    if (inflightSync.has(gid)) return inflightSync.get(gid);

    const task = fetchMap(guild)
      .then((map) => {
        if (map) cache.set(gid, map);
        return map;
      })
      .finally(() => {
        inflightSync.delete(gid);
      });
    inflightSync.set(gid, task);
    return task;
  }

  function runLocked(guildId, fn) {
    const gid = String(guildId);
    const prev = guildLocks.get(gid) || Promise.resolve();
    const next = prev.catch(() => null).then(fn);
    guildLocks.set(gid, next);
    next.finally(() => {
      if (guildLocks.get(gid) === next) guildLocks.delete(gid);
    }).catch(() => null);
    return next;
  }

  async function resolveLogChannel(guild, channelId) {
    if (!channelId) return null;
    let channel = guild.channels && guild.channels.cache ? guild.channels.cache.get(String(channelId)) : null;
    if (!channel && guild.channels && typeof guild.channels.fetch === "function") {
      channel = await safeRun(() => guild.channels.fetch(String(channelId)), {
        logger,
        label: "inviteTracker:channel.fetch",
      });
    }
    if (!channel || typeof channel.send !== "function") return null;
    return channel;
  }

  function onInviteCreate(invite) {
    if (!invite || !invite.code) return;
    const guildId = invite.guildId || (invite.guild && invite.guild.id);
    if (!guildId) return;
    const gid = String(guildId);
    if (!cache.has(gid)) cache.set(gid, new Map());
    const entry = normalizeInvite(invite);
    if (entry) cache.get(gid).set(entry.code, entry);
  }

  function onInviteDelete(invite) {
    if (!invite || !invite.code) return;
    const guildId = invite.guildId || (invite.guild && invite.guild.id);
    if (!guildId) return;
    const map = cache.get(String(guildId));
    if (map) map.delete(String(invite.code));
  }

  async function onMemberAdd(member) {
    if (!member || !member.guild || !member.id) return null;
    if (member.user && member.user.bot) return null;
    const guild = member.guild;
    const gid = String(guild.id);
    const cfg = store.getInviteTracker(gid);
    if (!cfg.enabled) return null;

    return runLocked(gid, async () => {
      const currentCfg = store.getInviteTracker(gid);
      if (!currentCfg.enabled) return null;

      const hadBaseline = cache.has(gid);
      const baseline = hadBaseline ? cache.get(gid) : null;
      let after = await fetchMap(guild);
      let deltas = [];

      if (after) {
        if (hadBaseline) {
          deltas = diffInviteMaps(baseline, after);
          cache.set(gid, after);
        } else {
          // Arranque en frío sin snapshot previo: diff entre dos fetches separados para no contar usos históricos.
          cache.set(gid, after);
          if (coldDelayMs > 0) await delay(coldDelayMs);
          const second = await fetchMap(guild);
          if (second) {
            deltas = diffInviteMaps(after, second);
            after = second;
            cache.set(gid, after);
          }
        }
      }

      let attribution;
      if (deltas.length > 0) {
        const best = deltas[0];
        const memberInviterTag =
          best.entry.inviterTag ||
          (guild.members && guild.members.cache
            ? guild.members.cache.get(best.entry.inviterId)?.user?.tag
            : null) ||
          null;
        attribution = {
          reason: "invite",
          code: best.code,
          inviterId: best.entry.inviterId,
          inviterTag: memberInviterTag,
          uses: best.entry.uses,
        };
      } else if (guild.vanityURLCode) {
        attribution = {
          reason: "vanity",
          code: String(guild.vanityURLCode),
          inviterId: null,
          inviterTag: null,
          uses: null,
        };
      } else {
        attribution = {
          reason: after ? "unknown" : "fetch_failed",
          code: null,
          inviterId: null,
          inviterTag: null,
          uses: null,
        };
      }

      const recorded = store.recordInviteJoin(gid, {
        memberId: member.id,
        inviterId: attribution.inviterId,
        inviterTag: attribution.inviterTag,
        code: attribution.code,
        uses: attribution.uses,
        reason: attribution.reason,
        ts: Date.now(),
      });

      store.addModlog(gid, {
        type: "invite_join",
        ts: Date.now(),
        targetId: String(member.id),
        inviterId: attribution.inviterId,
        code: attribution.code,
        reason: attribution.reason,
      });

      if (currentCfg.channelId) {
        const channel = await resolveLogChannel(guild, currentCfg.channelId);
        if (channel) {
          const embed = buildJoinLogEmbed({
            member,
            attribution,
            inviterStats: recorded ? recorded.stats : null,
          });
          await sendLog(channel, { embeds: [embed] });
        }
      }

      return attribution;
    });
  }

  async function onMemberRemove(member) {
    if (!member || !member.guild || !member.id) return null;
    const guild = member.guild;
    const gid = String(guild.id);
    const cfg = store.getInviteTracker(gid);
    if (!cfg.enabled) return null;

    const result = store.recordInviteLeave(gid, member.id, Date.now());
    if (result && result.counted) {
      store.addModlog(gid, {
        type: "invite_leave",
        ts: Date.now(),
        targetId: String(member.id),
        inviterId: result.record ? result.record.inviterId : null,
        code: result.record ? result.record.code : null,
      });
    }

    if (cfg.channelId) {
      const channel = await resolveLogChannel(guild, cfg.channelId);
      if (channel) {
        const embed = buildLeaveLogEmbed({
          member,
          record: result ? result.record : null,
          inviterStats: result ? result.stats : null,
        });
        await sendLog(channel, { embeds: [embed] });
      }
    }
    return result;
  }

  function dropGuild(guildId) {
    cache.delete(String(guildId));
    guildLocks.delete(String(guildId));
  }

  return {
    syncGuild,
    onInviteCreate,
    onInviteDelete,
    onMemberAdd,
    onMemberRemove,
    dropGuild,
    _cache: cache,
  };
}

module.exports = {
  createInviteTracker,
  diffInviteMaps,
  toMap,
  formatDuration,
  buildJoinLogEmbed,
  buildLeaveLogEmbed,
  buildInvitesEmbed,
  buildLeaderboardEmbed,
};
