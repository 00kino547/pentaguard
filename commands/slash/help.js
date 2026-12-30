const { EmbedBuilder, MessageFlags } = require("discord.js");

module.exports = {
  name: "help",
  description: "Muestra los comandos disponibles.",
  async execute(ctx) {
    const embed = new EmbedBuilder()
      .setTitle("Comandos (slash)")
      .setColor(0x2ecc71)
      .setDescription("Comandos disponibles como slash commands.")
      .addFields(
        {
          name: "Utilidad",
          value: [
            "/ping", "/help", "/uptime", "/botinfo", "/serverinfo", "/userinfo",
            "/avatar", "/membercount", "/invites", "/invitetracker", "/health", "/queue", "/invite",
          ].join(", "),
        },
        {
          name: "Moderacion",
          value: [
            "/say", "/purge", "/kick", "/ban", "/unban", "/slowmode", "/lock",
            "/unlock", "/role", "/nick", "/warn", "/warnings", "/clearwarnings",
            "/temprole",
          ].join(", "),
        },
        {
          name: "Sistema",
          value: [
            "/backup", "/restore", "/ticket", "/report", "/poll", "/remind",
            "/automod", "/automodkeyword", "/automodlist", "/dryrun",
            "/setreportchannel",
          ].join(", "),
        }
      );

    return ctx.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
