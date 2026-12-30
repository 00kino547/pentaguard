const { PermissionsBitField } = require("discord.js");
const visuals = require("../../src/utils/visuals");

const NEEDED_PERMISSIONS = [
  "ViewChannel", "SendMessages", "ReadMessageHistory", "ManageMessages",
  "ManageChannels", "ManageRoles", "ManageNicknames", "KickMembers",
  "BanMembers", "ManageGuild", "AddReactions", "UseExternalEmojis",
  "ModerateMembers",
];

module.exports = {
  name: "invite",
  description: "Muestra el link para invitar al bot.",
  async execute(ctx) {
    const permissions = PermissionsBitField.resolve(NEEDED_PERMISSIONS).toString();
    const url =
      `https://discord.com/oauth2/authorize?client_id=${ctx.client.user.id}` +
      `&scope=bot%20applications.commands&permissions=${permissions}`;
    return ctx.reply(
      visuals.info(ctx, "Invitar a Penta Guard", "Agrega el bot a tu servidor con los permisos de moderacion recomendados.", {
        banner: true,
        fields: [{ name: "Enlace de invitacion", value: url }],
      })
    );
  },
};
