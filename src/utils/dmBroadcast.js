const { EmbedBuilder } = require("discord.js");
const { getMembers, ACTION_TIMEOUT_MS, MAX_TOTAL_MS } = require("./apiSafe");
const { roundRobinTasks, runBucketBounded } = require("./bucketRunner");
const { ui } = require("./strings");

const SEND_TIMEOUT_MS = ACTION_TIMEOUT_MS;
const MAX_REPEATS = 20;
const MAX_CONTENT = 2000;
const DM_BURST = 5;
const DM_WINDOW_MS = 5000;

const inFlight = new Set();

async function broadcastDm(options = {}) {
  const {
    guild,
    text,
    repeats = 1,
    logger = console,
    label = "dm",
    concurrency,
    maxTotalMs = MAX_TOTAL_MS,
    sendTimeoutMs = SEND_TIMEOUT_MS,
    burst = DM_BURST,
    windowMs = DM_WINDOW_MS,
    fetchTimeoutMs,
  } = options;

  const base = { sent: 0, failed: 0, total: 0, targets: 0, repeats: 0, elapsedMs: 0, reasons: {}, skipped: false };
  if (!guild) return { ...base, skipped: true, reason: "sin guild" };
  if (inFlight.has(guild.id)) return { ...base, skipped: true, reason: "envio en curso" };

  const content = String(text || "").trim().slice(0, MAX_CONTENT);
  if (!content) return { ...base, skipped: true, reason: "sin mensaje" };

  const count = Math.max(1, Math.min(MAX_REPEATS, Math.floor(Number(repeats) || 1)));
  inFlight.add(guild.id);

  try {
    const members = await getMembers(guild, {
      timeoutMs: fetchTimeoutMs,
      logger,
      force: true,
      allowPartial: true,
    });
    const targets = members.filter((member) => member && member.user && !member.user.bot);
    if (targets.length === 0) {
      return { ...base, skipped: true, reason: "no se pudieron obtener miembros" };
    }

    const blocked = new Set();
    const brand = (ui && ui.brand) || {};
    const safeIcon = /^https?:\/\//i.test(brand.iconUrl || "") ? brand.iconUrl : undefined;
    const safeBanner = /^https?:\/\//i.test(brand.bannerUrl || "") ? brand.bannerUrl : undefined;
    const dmEmbed = new EmbedBuilder()
      .setColor(0xe74c3c)
      .setAuthor({ name: brand.name || "Penta Guard", iconURL: safeIcon })
      .setTitle("Mensaje")
      .setDescription(content)
      .setFooter({ text: [brand.footer, "DM"].filter(Boolean).join(" · "), iconURL: safeIcon })
      .setTimestamp(new Date());
    if (safeIcon) dmEmbed.setThumbnail(safeIcon);
    if (safeBanner) dmEmbed.setImage(safeBanner);

    const payload = {
      content,
      embeds: [dmEmbed],
      allowedMentions: { parse: ["everyone", "users", "roles"] },
    };

    const tasks = roundRobinTasks(targets, count);
    const result = await runBucketBounded(
      tasks,
      ({ item }) => {
        if (blocked.has(item.id)) return null;
        return item.send(payload).catch((error) => {
          if (error && [50007, 50013, 403].includes(error.code)) blocked.add(item.id);
          throw error;
        });
      },
      {
        logger,
        label,
        burst,
        windowMs,
        timeoutMs: sendTimeoutMs,
        concurrency: concurrency || Math.min(Math.max(8, targets.length), 24),
        maxTotalMs,
        gapMs: 15,
        countNull: false,
      }
    );

    return {
      sent: result.ok,
      failed: result.failed,
      total: result.total,
      targets: targets.length,
      repeats: count,
      elapsedMs: result.elapsedMs,
      reasons: result.reasons,
      skipped: false,
      stoppedByTime: result.stoppedByTime,
    };
  } finally {
    inFlight.delete(guild.id);
  }
}

module.exports = {
  broadcastDm,
  SEND_TIMEOUT_MS,
  DM_BURST,
  DM_WINDOW_MS,
  MAX_REPEATS,
  MAX_TOTAL_MS,
  MAX_CONTENT,
};
