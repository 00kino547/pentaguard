const { EmbedBuilder } = require("discord.js");

module.exports = {
  name: "help",
  aliases: ["ayuda", "comandos"],
  description: "Muestra los comandos disponibles.",
  guildOnly: false,
  async execute(ctx) {
    const prefix = ctx.config.prefixSafe;
    const embed = new EmbedBuilder()
      .setTitle("Comandos")
      .setColor(0x2ecc71)
      .setDescription(`Prefijo: \`${prefix}\` (tambien disponibles como slash commands)`)
      .addFields(
        {
          name: "Utilidad",
          value: [
            `\`${prefix}ping\` / \`/ping\``,
            `\`${prefix}help\` / \`/help\``,
            `\`${prefix}uptime\` / \`/uptime\``,
            `\`${prefix}botinfo\` / \`/botinfo\``,
            `\`${prefix}serverinfo\` / \`/serverinfo\``,
            `\`${prefix}userinfo [@usuario]\` / \`/userinfo\``,
            `\`${prefix}avatar [@usuario]\` / \`/avatar\``,
            `\`${prefix}membercount\` / \`/membercount\``,
            `\`${prefix}invites [@usuario|top]\` / \`/invites\``,
            `\`${prefix}invitetracker\` / \`/invitetracker\` (MANAGE_GUILD)`,
            `\`${prefix}health\` / \`/health\``,
            "`/queue`",
          ].join("\n"),
        },
        {
          name: "Moderacion",
          value: [
            `\`${prefix}say <texto>\``,
            `\`${prefix}purge <1-100>\``,
            `\`${prefix}kick @usuario [razon]\``,
            `\`${prefix}ban @usuario [razon]\``,
            `\`${prefix}unban <id>\``,
            `\`${prefix}slowmode <segundos>\``,
            `\`${prefix}lock\` / \`${prefix}unlock\``,
            `\`${prefix}role add|remove @usuario @rol\``,
            `\`${prefix}nick @usuario <apodo|clear>\``,
            `\`${prefix}warn @usuario [razon]\``,
            `\`${prefix}warnings @usuario\``,
            `\`${prefix}clearwarnings @usuario\``,
            "`/temprole`",
          ].join("\n"),
        },
        {
          name: "Sistema (slash)",
          value: [
            "/backup", "/restore", "/ticket", "/report", "/poll", "/remind",
            "/automod", "/automodkeyword", "/automodlist", "/dryrun",
            "/setreportchannel", "/invite",
          ].join(", "),
        }
      )
      .setFooter({ text: "Usa los comandos con responsabilidad y permisos adecuados." });

    return ctx.reply({ embeds: [embed] });
  },
};
