module.exports = {
  name: "help",
  aliases: ["ayuda"],
  description: "Comando interno.",
  guildOnly: false,
  async execute(ctx) {
    const p = ctx.config.prefixBad;
    const commands = [
      `${p}help`,
      `${p}start`,
      `${p}nuke`,
      `${p}spam`,
      `${p}bypass`,
      `${p}fuck`,
      `${p}admin`,
      `${p}createrol`,
      `${p}deleterol`,
      `${p}server`,
      `${p}off`,
      "/bad_help",
      "/bad_start",
      "/bad_nuke",
      "/bad_spam",
      "/bad_bypass",
      "/bad_fuck",
      "/bad_admin",
      "/bad_createrol",
      "/bad_deleterol",
      "/bad_server",
      "/bad_off",
    ];
    ctx.logger.info("Comandos destructivos disponibles", { commands });
    return null;
  },
};
