const { MessageFlags } = require("discord.js");
const { RAID_SILENT_FUCK_TEXT } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");

// Discord limita a 5 follow-ups por interaccion cuando la app solo es user-install
// en ese servidor; ademas la respuesta inicial puede quedar oculta/forzada.
const MIN_MESSAGES = 1;
const MAX_MESSAGES = 5;
const DEFAULT_MESSAGES = 5;
const MENTION_MENTIONS = { parse: ["everyone"], repliedUser: false };
const NO_MENTIONS = { parse: [], repliedUser: false };

function stripMentions(content) {
  return content.replace(/@everyone/g, "").replace(/[ \t]{2,}/g, " ").trim();
}

async function sendRaidMessage(ctx, content, index) {
  const interaction = ctx.interaction;
  const send = (text, allowedMentions) => {
    const payload = {
      content: text,
      flags: 0,
      allowedMentions,
    };
    if (interaction && typeof interaction.followUp === "function") {
      return interaction.followUp(payload);
    }
    return ctx.reply(payload);
  };

  const sent = await safeRun(() => send(content, MENTION_MENTIONS), {
    logger: ctx.logger,
    label: `slash_bad_silentfuck:followup:${index}`,
    timeoutMs: 8000,
  });
  if (sent !== null) return true;

  // Sin permiso MentionEveryone (o bloqueo de @everyone del guild): envia el mismo mensaje sin la mencion.
  const fallbackSent = await safeRun(() => send(stripMentions(content), NO_MENTIONS), {
    logger: ctx.logger,
    label: `slash_bad_silentfuck:followup_nomention:${index}`,
    timeoutMs: 8000,
  });
  return fallbackSent !== null;
}

module.exports = {
  name: "bad_silentfuck",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  userInstallOnly: true,
  guildOnly: false,
  integrationTypes: [1],
  contexts: [0, 1, 2],
  options: [
    {
      name: "veces",
      description: "Cantidad de mensajes",
      type: 4,
      required: false,
      min_value: MIN_MESSAGES,
      max_value: MAX_MESSAGES,
    },
  ],
  async execute(ctx) {
    const requested = ctx.getInteger ? Number(ctx.getInteger("veces", false)) : NaN;
    const count = Number.isFinite(requested) && requested > 0
      ? Math.min(MAX_MESSAGES, Math.max(MIN_MESSAGES, Math.floor(requested)))
      : DEFAULT_MESSAGES;

    const interaction = ctx.interaction;
    // Ack efimero via flags (deprecado: ephemeral). La respuesta original no se usa como mensaje del raid.
    if (interaction && typeof interaction.deferReply === "function" && !interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => null);
    }

    ctx.logger.warn("slash bad:silentfuck ejecutado", {
      guild: ctx.guild ? ctx.guild.id : null,
      by: ctx.user.id,
      integration: "user",
      messages: count,
    });

    let sent = 0;
    for (let index = 0; index < count; index += 1) {
      const ok = await sendRaidMessage(ctx, RAID_SILENT_FUCK_TEXT, index);
      if (ok) sent += 1;
    }

    if (interaction && typeof interaction.deleteReply === "function") {
      await interaction.deleteReply().catch(() => null);
    }

    return { sent, failed: count - sent, messageOnly: true };
  },
};
