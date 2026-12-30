const { MessageFlags } = require("discord.js");
const { buildHelpText } = require("../prefix_bad/help");
const { ackPayload } = require("./_shared");

module.exports = {
  name: "bad_help",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: false,
  async execute(ctx) {
    return ctx.reply({ ...ackPayload(ctx, "Comandos internos", buildHelpText(ctx.config.prefixBad)), flags: MessageFlags.Ephemeral });
  },
};
