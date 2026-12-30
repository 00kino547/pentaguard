const { RAID_TEXT, raidPayload, defer, progress, finish, deleteChannels, safeCreateTextChannel } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_nuke",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    const startedAt = Date.now();
    await defer(ctx);
    ctx.logger.warn("slash bad:nuke ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const channels = Array.from(ctx.guild.channels.cache.values());
    await progress(ctx, "Nuke en curso", "Eliminando canales del servidor y creando canal principal.", [
      { name: "Canales a eliminar", value: String(channels.length), inline: true },
    ]);

    await deleteChannels(channels, ctx.logger, "slash_bad_nuke");

    const channel = await safeCreateTextChannel(ctx.guild, strings.channelNames.nuke, ctx.logger, "slash_bad_nuke:create");
    let posted = false;
    if (channel) {
      posted = Boolean(await safeRun(() => channel.send(raidPayload(RAID_TEXT, { ctx })), { logger: ctx.logger, label: "slash_bad_nuke:send" }));
    }
    return finish(ctx, posted ? "Servidor recreado y mensaje publicado." : "Canales eliminados; revisa la creacion del canal principal.", {
      title: "Resumen de ejecucion",
      kind: channel ? "danger" : "warning",
      fields: [
        { name: "Canales eliminados (objetivo)", value: String(channels.length), inline: true },
        { name: "Canal principal", value: channel ? `<#${channel.id}>` : "No creado", inline: true },
        { name: "Tiempo", value: `${((Date.now() - startedAt) / 1000).toFixed(1)}s`, inline: true },
      ],
    });
  },
};
