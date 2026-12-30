const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "automodkeyword",
  description: "Agrega o quita palabras bloqueadas.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "accion", description: "add o remove", type: 3, required: true, choices: [
      { name: "add", value: "add" },
      { name: "remove", value: "remove" },
    ] },
    { name: "palabra", description: "Palabra", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const action = String(ctx.getString("accion", true)).toLowerCase();
    const word = String(ctx.getString("palabra", true) || "").trim().toLowerCase().slice(0, 60);
    if (!word) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Palabra vacia."));
    const current = ctx.store.getAutomod(ctx.guild.id);
    const words = new Set((current.keywords || []).map((w) => String(w).toLowerCase()));
    if (action === "add") words.add(word);
    else words.delete(word);

    ctx.store.setAutomod(ctx.guild.id, { keywords: Array.from(words) });
    ctx.store.addAudit(ctx.guild.id, { type: "automod_keyword", by: ctx.user.id, byTag: ctx.user.tag, action, word });

    const msg = action === "add" ? t("keywordAdded", word) : t("keywordRemoved", word);
    return ctx.reply(
      visuals.success(ctx, "Lista de palabras", msg, {
        ephemeral: true,
        fields: [{ name: "Total bloqueadas", value: visuals.inlineCode(words.size), inline: true }],
      })
    );
  },
};
