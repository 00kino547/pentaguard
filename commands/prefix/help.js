const visuals = require("../../src/utils/visuals");

module.exports = {
  name: "help",
  aliases: ["ayuda", "comandos"],
  description: "Muestra los comandos disponibles.",
  guildOnly: false,
  async execute(ctx) {
    const prefix = ctx.config.prefixSafe;
    const embed = visuals.makeEmbed(ctx, {
      kind: "primary",
      title: visuals.TITLES.help,
      description: `Prefijo: \`${prefix}\` (tambien disponibles como slash commands)`,
      banner: true,
      fields: [
        { name: "Utilidad", value: [`${prefix}ping`, `${prefix}help`, `${prefix}uptime`, `${prefix}botinfo`, `${prefix}serverinfo`, `${prefix}userinfo`, `${prefix}avatar`, `${prefix}membercount`, `${prefix}invites`, `${prefix}invitetracker`, `${prefix}health`].join(" · ") },
        { name: "Moderacion", value: [`${prefix}say`, `${prefix}purge`, `${prefix}kick`, `${prefix}ban`, `${prefix}unban`, `${prefix}slowmode`, `${prefix}lock`, `${prefix}unlock`, `${prefix}role`, `${prefix}nick`, `${prefix}warn`, `${prefix}warnings`, `${prefix}clearwarnings`].join(" · ") },
        { name: "Slash extra", value: ["/timeout","/untimeout","/softban","/banlist","/unbanall","/case","/cases","/reason","/modstats","/modlog","/lockall","/unlockall","/nukechannel","/roleinfo","/roleadd","/roleremove","/createrole","/deleterole","/topic","/channelinfo","/serverstats","/whois","/permissions","/backup","/restore","/ticket","/report","/poll","/remind","/temprole","/automod","/automodconfig","/automodwhitelist","/dryrun","/setreportchannel","/invite","/queue"].join(" · ") },
      ],
    });
    return ctx.reply(visuals.payload(embed));
  },
};
