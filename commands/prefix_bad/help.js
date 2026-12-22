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
      `${p}massnick <apodo|clear> - apodo masivo`,
      `${p}off - apaga el bot (owner)`,
      "",
      "Slash: /bad_help /bad_start /bad_nuke /bad_spam /bad_bypass /bad_fuck /bad_admin /bad_createrol /bad_deleterol /bad_server /bad_dmall /bad_massnick /bad_off",
    ];

    try {
      await ctx.message.author.send(lines.join("\n"));
    } catch (error) {
      ctx.logger.warn("No se pudo DM help interno", {
        user: ctx.message.author.id,
        error: error.message,
      });
    }
    return null;
  },
};
