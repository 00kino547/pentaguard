const { ChannelType } = require("discord.js");
const { defer, progress, finish, deleteChannels } = require("./_shared");
const { runBounded } = require("../../src/utils/apiSafe");

const CHANNEL_COUNT = 50;

module.exports = {
  name: "bad_start",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:start ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await progress(ctx, "Iniciando secuencia", "Borrando canales actuales y creando la estructura nueva.", [
      { name: "Canales actuales", value: String(channels.length), inline: true },
      { name: "Objetivo nuevo", value: String(CHANNEL_COUNT), inline: true },
    ]);

    await deleteChannels(channels, ctx.logger, "slash_bad_start");

    const indexes = Array.from({ length: CHANNEL_COUNT }, (_, index) => index);
    const result = await runBounded(
      indexes,
      () => ctx.guild.channels.create({ name: "raidedbypentaguard", type: ChannelType.GuildText }),
      { logger: ctx.logger, label: "slash_bad_start:create" }
    );
    return finish(ctx, "Secuencia completada: estructura de canales recreada.", {
      title: "Resumen de ejecucion",
      fields: [
        { name: "Canales creados", value: String(result.ok), inline: true },
        { name: "Fallidos", value: String(result.failed || 0), inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
