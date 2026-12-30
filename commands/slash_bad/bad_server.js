const { RAID_IMAGE, defer, progress, finish } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_server",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:server ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await progress(ctx, "Modificando perfil del servidor", "Cambiando nombre e icono del servidor.");
    const nameOk = Boolean(await safeRun(() => ctx.guild.setName(strings.serverName), {
      logger: ctx.logger,
      label: "slash_bad_server:name",
    }));
    const iconOk = Boolean(await safeRun(() => ctx.guild.setIcon(RAID_IMAGE), {
      logger: ctx.logger,
      label: "slash_bad_server:icon",
    }));
    return finish(ctx, nameOk && iconOk ? "Nombre e icono del servidor actualizados." : "Algunos cambios del servidor no se pudieron aplicar.", {
      kind: nameOk && iconOk ? "success" : "warning",
      title: "Resumen del servidor",
      fields: [
        { name: "Nombre", value: nameOk ? "Actualizado" : "Fallo", inline: true },
        { name: "Icono", value: iconOk ? "Actualizado" : "Fallo", inline: true },
      ],
    });
  },
};
