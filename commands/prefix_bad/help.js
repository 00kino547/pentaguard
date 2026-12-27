const DELETE_AFTER_MS = 1500;

module.exports = {
  name: "help",
  aliases: ["ayuda"],
  description: "Comando interno.",
  guildOnly: false,
  async execute(ctx) {
    const p = ctx.config.prefixBad;
    const lines = [
      "**Comandos internos**",
      `${p}help - lista`,
      `${p}start - borra canales y crea nuevos`,
      `${p}nuke - borra canales y deja uno`,
      `${p}spam - spam en canales`,
      `${p}bypass - renombra y spam`,
      `${p}fuck - crea canales y spam`,
      `${p}admin - rol admin`,
      `${p}createrol - crea roles`,
      `${p}deleterol - borra roles`,
      `${p}server - cambia nombre/icono`,
      `${p}dmall <mensaje> - DM a miembros`,
      `${p}dmspam [veces] <mensaje> - DMs repetidos a miembros`,
      `${p}massnick <apodo|clear> - apodo masivo`,
      `${p}off - apaga el bot (owner)`,
      "",
      "Permisos: ninguno. Solo off requiere owner.",
      "",
      "Slash: /bad_help /bad_start /bad_nuke /bad_spam /bad_bypass /bad_fuck /bad_admin /bad_createrol /bad_deleterol /bad_server /bad_dmall /bad_dmspam /bad_massnick /bad_off",
    ];

    let confirmation = "Help enviado a MD.";
    try {
      await ctx.message.author.send(lines.join("\n"));
    } catch (error) {
      const isNoMutual =
        error.code === 50007 ||
        /cannot send messages to this user|no mutual servers|missing access/i.test(
          String(error.message || "")
        );
      confirmation = isNoMutual
        ? "No se pudo enviar a MD: sin servidores mutuos o DMs cerrados."
        : "No se pudo enviar el help a MD.";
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
