const { MessageFlags } = require("discord.js");
const { ui, interpolate } = require("../../src/utils/strings");
const visuals = require("../../src/utils/visuals");
const { getGuildMode } = require("../../src/utils/guildModes");
const { slashHelpLine } = require("../prefix_bad/help");

module.exports = {
  name: "bad_help",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: false,
  async execute(ctx) {
    const prefix = ctx.config.prefixBad || "ñ:";
    const passive = getGuildMode(ctx.guild, ctx.config || {}) === "passive";
    const embed = visuals.makeEmbed(ctx, {
      kind: "purple",
      title: "Comandos internos",
      description: ui.internalHelpFooter,
      banner: true,
      thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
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
    return ctx.reply({ embeds: [embed], flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  },
};
