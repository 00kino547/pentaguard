const { ui, interpolate } = require("../../src/utils/strings");

const DELETE_AFTER_MS = 1500;

function buildHelpText(prefix) {
  return [
    ui.internalHelpTitle,
    ...ui.internalHelpLines.map((line) => interpolate(line, { prefix })),
    "",
    ui.internalHelpFooter,
    "",
    ui.internalHelpSlash,
  ].join("\n");
}

module.exports = {
  name: "help",
  aliases: ["ayuda"],
  description: "Comando interno.",
  guildOnly: false,
  buildHelpText,
  async execute(ctx) {
    const text = buildHelpText(ctx.config.prefixBad);

    let confirmation = ui.internalHelpSent;
    try {
      await ctx.message.author.send(text);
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

    const sent = await ctx.reply(confirmation);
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
