const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, runAction } = require("../../src/utils/safeCommand");
const { parseDuration } = require("../../src/utils/duration");

module.exports = {
  name: "slowmode",
  description: "Configura slowmode del canal (0 = off, o 5s / 2m / 1h).",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  options: [
    { name: "duracion", description: "0 para desactivar, o duracion como 5s, 2m, 1h (max 6h)", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const raw = String(ctx.getString("duracion", true) || "").trim().toLowerCase();
    let seconds = 0;
    if (raw !== "0" && raw !== "off") {
      const parsed = parseDuration(raw, { minMs: 1000, maxMs: 21_600_000 });
      if (!parsed.ok) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, parsed.error));
      seconds = Math.floor(parsed.ms / 1000);
    }

    const reason = `Slowmode ${seconds === 0 ? "desactivado" : `${seconds}s`} por ${ctx.user.tag}`;
    const failure = await runAction(ctx, {
      label: "slash:slowmode",
      run: () => ctx.channel.setRateLimitPerUser(seconds, reason),
    });
    if (failure) return ctx.reply(failure);

    return ctx.reply(
      visuals.success(ctx, "Slowmode actualizado", seconds === 0 ? "Slowmode desactivado en este canal." : `Slowmode configurado a **${seconds}s** en <#${ctx.channel.id}>.`, {
        fields: [
          { name: "Canal", value: `<#${ctx.channel.id}>`, inline: true },
          { name: "Estado", value: seconds === 0 ? "OFF" : `${seconds}s`, inline: true },
        ],
      })
    );
  },
};
