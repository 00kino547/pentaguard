const visuals = require("../../src/utils/visuals");

const CATEGORIES = [
  {
    name: "Utilidad",
    commands: [
      "/ping", "/help", "/uptime", "/botinfo", "/serverinfo", "/userinfo",
      "/avatar", "/membercount", "/invites", "/invitetracker", "/health", "/queue", "/invite",
      "/roleinfo", "/channelinfo", "/serverstats", "/whois", "/permissions",
    ],
  },
  {
    name: "Moderacion",
    commands: [
      "/say", "/purge", "/kick", "/ban", "/unban", "/softban", "/timeout", "/untimeout", "/mute", "/unmute",
      "/warn", "/warnings", "/clearwarnings", "/slowmode", "/lock", "/unlock",
      "/lockall", "/unlockall", "/nukechannel", "/nick", "/massnick", "/role", "/temprole",
      "/case", "/cases", "/reason", "/modstats", "/modlog",
    ],
  },
  {
    name: "Canales y roles",
    commands: [
      "/topic", "/roleadd", "/roleremove", "/createrole", "/deleterole",
      "/banlist", "/unbanall",
    ],
  },
  {
    name: "Sistema",
    commands: [
      "/backup", "/restore", "/ticket", "/report", "/poll", "/remind",
      "/automod", "/automodkeyword", "/automodlist", "/automodconfig",
      "/automodwhitelist", "/setreportchannel",
    ],
  },
];

module.exports = {
  name: "help",
  description: "Muestra los comandos disponibles.",
  async execute(ctx) {
    const embed = visuals.makeEmbed(ctx, {
      kind: "primary",
      title: visuals.TITLES.help,
      description: `Penta Guard ${visuals.versionText()} · Moderacion y utilidad en slash commands.`,
      banner: true,
      thumbnail: visuals.safeUrl(visuals.BRAND.iconUrl),
      fields: [
        ...CATEGORIES.map((c) => ({
          name: `${c.name} (${c.commands.length})`,
          value: c.commands.map((cmd) => `\`${cmd}\``).join(" · "),
          inline: false,
        })),
        {
          name: "Permisos",
          value: "Los comandos de moderacion requieren sus permisos de Discord correspondientes; owners tienen acceso completo.",
          inline: false,
        },
      ],
    });
    return ctx.reply(visuals.payload(embed, { ephemeral: true }));
  },
};
