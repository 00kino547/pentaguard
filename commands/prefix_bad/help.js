const { ui, interpolate } = require("../../src/utils/strings");
const { getGuildMode } = require("../../src/utils/guildModes");
const visuals = require("../../src/utils/visuals");

const DELETE_AFTER_MS = 1500;
const SLASH_EXCLUDED_IN_PASSIVE = new Set(["/bad_dryrun"]);

function slashHelpLine(passive = false) {
  const raw = String(ui.internalHelpSlash || "");
  const tokens = raw.split(/\s+/).filter(Boolean);
  const kept = passive ? tokens.filter((t) => !SLASH_EXCLUDED_IN_PASSIVE.has(t.toLowerCase())) : tokens;
  return kept.join(" ");
}

function isPassiveGuild(ctx) {
  return getGuildMode(ctx && ctx.guild, ctx && ctx.config || {}) === "passive";
}

function buildHelpText(prefix, options = {}) {
  return [
    ui.internalHelpTitle,
    ...ui.internalHelpLines.map((line) => interpolate(line, { prefix })),
    "",
    ui.internalHelpFooter,
    "",
    slashHelpLine(Boolean(options.passive)),
  ].join("\n");
}

module.exports = {
  name: "help",
  aliases: ["ayuda"],
  description: "Comando interno.",
  guildOnly: false,
  buildHelpText,
  slashHelpLine,
  async execute(ctx) {
    const passive = isPassiveGuild(ctx);
    const text = buildHelpText(ctx.config.prefixBad, { passive });

    let confirmation = ui.internalHelpSent;
    try {
      const prefix = ctx.config.prefixBad;
      const helpEmbed = visuals.makeEmbed(ctx, {
        kind: "purple",
        title: "Comandos internos",
        description: ui.internalHelpFooter,
        banner: true,
        fields: [
          {
            name: `Prefijo (${prefix})`,
            value: visuals.truncate(
              ui.internalHelpLines.map((line) => `\`${interpolate(line, { prefix })}\``).join("\n"),
              1024
            ),
            inline: false,
          },
          {
            name: "Slash internos",
            value: visuals.truncate(slashHelpLine(passive), 1024),
            inline: false,
          },
        ],
      });
      await ctx.message.author.send({ content: text.slice(0, 1900), embeds: [helpEmbed] });
    } catch (error) {
      const isNoMutual =
        error.code === 50007 ||
        /cannot send messages to this user|no mutual servers|missing access/i.test(
          String(error.message || "")
        );
      confirmation = isNoMutual ? ui.internalHelpNoMutual : ui.internalHelpFailed;
      ctx.logger.warn("No se pudo DM help interno", {
        user: ctx.message.author.id,
        error: error.message,
      });
    }

    const confirmPayload = visuals.info(ctx, "Help interno", confirmation, {
      ephemeral: true,
      banner: true,
      thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
    });
    const sent = await ctx.reply(confirmPayload);
    const messages = [ctx.message, sent].filter(Boolean);
    const timer = setTimeout(() => {
      for (const message of messages) {
        if (typeof message.delete === "function") {
          message.delete().catch(() => null);
        }
      }
    }, DELETE_AFTER_MS);
    timer.unref?.();
    return null;
  },
};
