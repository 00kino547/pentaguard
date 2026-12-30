const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

const MAX_SCAN = 200;
const MAX_DELETE = 100;
const OLD_MESSAGE_MS = 14 * 86_400_000;

function matchFilter(message, filter, userId) {
  const content = String(message.content || "");
  if (filter === "bots") return Boolean(message.author && message.author.bot);
  if (filter === "links") return /https?:\/\/|discord\.gg\//i.test(content);
  if (filter === "embeds") return Boolean(message.embeds && message.embeds.length);
  if (filter === "mentions") return Boolean(message.mentions && (message.mentions.users.size || message.mentions.roles.size || /@everyone|@here/.test(content)));
  if (filter === "user") return Boolean(userId && message.author && message.author.id === userId);
  return true;
}

module.exports = {
  name: "purge",
  description: "Borra mensajes recientes con filtros y dry-run.",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  options: [
    { name: "cantidad", description: "Cantidad objetivo (1-100, default 50)", type: 4, required: false, min_value: 1, max_value: 100 },
    { name: "filtro", description: "Filtro de mensajes", type: 3, required: false, choices: [
      { name: "all", value: "all" },
      { name: "bots", value: "bots" },
      { name: "links", value: "links" },
      { name: "embeds", value: "embeds" },
      { name: "mentions", value: "mentions" },
      { name: "user", value: "user" },
    ] },
    { name: "usuario", description: "Usuario para filtro user", type: 6, required: false },
    { name: "dry_run", description: "Simular sin borrar", type: 5, required: false },
    { name: "antes", description: "ID de mensaje limite superior", type: 3, required: false },
    { name: "despues", description: "ID de mensaje limite inferior", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS", "MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const amount = Math.max(1, Math.min(MAX_DELETE, Number(ctx.getInteger("cantidad", false)) || 50));
    const filter = String(ctx.getString("filtro", false) || "all");
    const user = ctx.getUserOption("usuario", false);
    const dryRun = Boolean(ctx.getBoolean("dry_run", false));
    const before = String(ctx.getString("antes", false) || "").replace(/[<@!>]/g, "").trim() || undefined;
    const after = String(ctx.getString("despues", false) || "").replace(/[<@!>]/g, "").trim() || undefined;

    if (filter === "user" && !user) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Indica un usuario para el filtro `user`."));
    }

    const fetched = await safeRun(
      () => ctx.channel.messages.fetch({ limit: MAX_SCAN, before, after }),
      { logger: ctx.logger, label: "slash:purge:fetch", timeoutMs: 10_000 }
    );
    if (!fetched) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude leer el historial del canal."));

    const now = Date.now();
    const matched = [];
    let skippedOld = 0;
    for (const message of fetched.values()) {
      if (matched.length >= amount) break;
      if (!matchFilter(message, filter, user && user.id)) continue;
      if (now - message.createdTimestamp > OLD_MESSAGE_MS) {
        skippedOld += 1;
        continue;
      }
      matched.push(message);
    }

    const previewFields = [
      { name: "Coincidencias", value: visuals.inlineCode(matched.length), inline: true },
      { name: "Filtro", value: visuals.inlineCode(filter), inline: true },
      { name: "Ignorados (>14 dias)", value: visuals.inlineCode(skippedOld), inline: true },
      { name: "Canal", value: `<#${ctx.channel.id}>`, inline: true },
    ];

    if (dryRun) {
      return ctx.reply(
        visuals.info(ctx, visuals.TITLES.dryRun, "No se borro ningun mensaje.", {
          ephemeral: true,
          banner: false,
          fields: previewFields,
        })
      );
    }
    if (matched.length === 0) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No hay mensajes que cumplan el filtro."));
    }

    const deleted = await safeRun(
      () => ctx.channel.bulkDelete(matched, true),
      { logger: ctx.logger, label: "slash:purge:delete", timeoutMs: 10_000 }
    );
    const count = deleted ? deleted.size : 0;
    if (count === 0) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude borrar los mensajes."));

    ctx.store.addCase(ctx.guild.id, {
      type: "purge",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Purge: ${filter} · ${count} mensajes`,
      extra: { channelId: ctx.channel.id, filter, count },
    });

    return ctx.reply(
      visuals.action(ctx, {
        kind: "info",
        title: "Mensajes eliminados",
        description: `Se borraron **${count}** mensajes en <#${ctx.channel.id}>.`,
        moderator: visuals.userTag(ctx.user),
        extra: [
          { name: "Filtro", value: visuals.inlineCode(filter), inline: true },
          { name: "Ignorados (>14 dias)", value: visuals.inlineCode(skippedOld), inline: true },
        ],
      })
    );
  },
};
