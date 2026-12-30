const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "topic",
  description: "Establece o limpia el topic del canal actual.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  options: [
    { name: "texto", description: "Nuevo topic ('clear' para limpiar)", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const raw = String(ctx.getString("texto", true) || "").trim();
    const next = raw.toLowerCase() === "clear" ? null : raw.slice(0, 1024);
    const failure = await runAction(ctx, {
      label: "slash:topic",
      run: () => ctx.channel.setTopic(next, `Topic por ${ctx.user.tag}`),
    });
    if (failure) return ctx.reply(failure);
    return ctx.reply(visuals.success(ctx, "Topic actualizado", next ? `Nuevo topic en <#${ctx.channel.id}>.` : "Topic eliminado.", {
      fields: [{ name: "Topic", value: next ? visuals.truncate(next, 1024) : "_Vacio_", inline: false }],
    }));
  },
};
