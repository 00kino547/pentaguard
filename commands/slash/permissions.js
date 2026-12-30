const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild } = require("../../src/utils/safeCommand");

const CHECKS = [
  "ViewChannel", "SendMessages", "EmbedLinks", "AttachFiles",
  "ReadMessageHistory", "ManageMessages", "ManageChannels", "ManageRoles",
  "ManageNicknames", "ManageGuild", "KickMembers", "BanMembers", "ModerateMembers",
];

module.exports = {
  name: "permissions",
  description: "Muestra los permisos efectivos del bot y del usuario en este canal.",
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const me = ctx.guild.members.me;
    const botPerms = [];
    const userPerms = [];
    for (const key of CHECKS) {
      const bit = PermissionFlagsBits[key];
      const flag = "✓";
      const cross = "✗";
      botPerms.push(`${me && me.permissions.has(bit) ? flag : cross} ${key}`);
      userPerms.push(`${ctx.member && ctx.member.permissions.has(bit) ? flag : cross} ${key}`);
    }
    return ctx.reply(
      visuals.info(ctx, "Permisos efectivos", `Canal <#${ctx.channel ? ctx.channel.id : ctx.guild.id}>.`, {
        banner: false,
        fields: [
          { name: "Penta Guard", value: botPerms.join("\n"), inline: true },
          { name: "Tu cuenta", value: userPerms.join("\n"), inline: true },
        ],
      })
    );
  },
};
