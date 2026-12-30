const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, resolveTarget } = require("../../src/utils/safeCommand");

const KEY_PERMS = [
  "Administrator", "ManageGuild", "ManageRoles", "ManageChannels",
  "ManageMessages", "KickMembers", "BanMembers", "ModerateMembers",
];

module.exports = {
  name: "whois",
  description: "Muestra identidad, roles y permisos efectivos de un miembro.",
  options: [
    { name: "usuario", description: "Usuario a consultar", type: 6, required: false },
  ],
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const user = ctx.getUserOption("usuario", false) || ctx.user;
    const member = await resolveTarget(ctx, user);
    if (!member) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Miembro no encontrado."));
    const roles = member.roles.cache
      .filter((r) => r.id !== ctx.guild.id)
      .sort((a, b) => b.position - a.position)
      .map((r) => r.toString())
      .slice(0, 10);
    const perms = member.permissions && typeof member.permissions.has === "function"
      ? KEY_PERMS.filter((p) => member.permissions.has(PermissionFlagsBits[p]))
      : [];
    return ctx.reply(
      visuals.info(ctx, "Whois", `${visuals.userTag(member.user || user)} · ${member.displayName || ""}`, {
        banner: false,
        thumbnail: visuals.memberAvatar(member),
        fields: [
          { name: "ID", value: visuals.inlineCode(member.id), inline: true },
          { name: "Cuenta creada", value: visuals.formatDate(member.user && member.user.createdAt), inline: true },
          { name: "Ingreso", value: visuals.formatDate(member.joinedAt), inline: true },
          { name: "Rol mas alto", value: member.roles.highest ? member.roles.highest.toString() : visuals.LABELS.none, inline: true },
          { name: `Roles (${Math.max(0, member.roles.cache.size - 1)})`, value: roles.length ? roles.join(", ") : "Sin roles", inline: false },
          { name: "Permisos clave", value: perms.length ? perms.join(", ") : "Ninguno de los clave", inline: false },
        ],
      })
    );
  },
};
