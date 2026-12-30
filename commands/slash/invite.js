const { PermissionsBitField, MessageFlags } = require("discord.js");

const NEEDED_PERMISSIONS = [
  "ViewChannel",
  "SendMessages",
  "ReadMessageHistory",
  "ManageMessages",
  "ManageChannels",
  "ManageRoles",
  "ManageNicknames",
  "KickMembers",
  "BanMembers",
  "ManageGuild",
  "AddReactions",
  "UseExternalEmojis",
];

module.exports = {
  name: "invite",
  description: "Muestra el link para invitar al bot.",
  async execute(ctx) {
    const permissions = PermissionsBitField.resolve(NEEDED_PERMISSIONS).toString();
    const url =
      `https://discord.com/oauth2/authorize?client_id=${ctx.client.user.id}` +
      `&scope=bot%20applications.commands&permissions=${permissions}`;

    return ctx.reply({ content: url, flags: MessageFlags.Ephemeral });
  },
};
