const { PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild } = require("../../src/utils/safeCommand");

const KEY_PERMS = [
  "Administrator", "ManageGuild", "ManageRoles", "ManageChannels",
  "ManageMessages", "KickMembers", "BanMembers", "ModerateMembers",
];

module.exports = {
  name: "roleinfo",
  description: "Muestra informacion detallada de un rol.",
  options: [
    { name: "rol", description: "Rol a consultar", type: 8, required: true },
  ],
  async execute(ctx) {
    const denied = await requireGuild(ctx);
    if (denied) return ctx.reply(denied);
    const role = ctx.getRoleOption("rol", true);
    if (!role) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Rol no encontrado."));
    const perms = KEY_PERMS.filter((p) => role.permissions.has(PermissionFlagsBits[p]));
    return ctx.reply(
      visuals.info(ctx, `Rol: ${role.name}`, "Detalles y permisos clave.", {
        banner: false,
        fields: [
          { name: "ID", value: visuals.inlineCode(role.id), inline: true },
          { name: "Miembros", value: visuals.inlineCode(role.members ? role.members.size : 0), inline: true },
          { name: "Posicion", value: visuals.inlineCode(role.position), inline: true },
          { name: "Color", value: visuals.inlineCode(`#${role.hexColor}`), inline: true },
          { name: "Mencionable", value: role.mentionable ? visuals.LABELS.yes : visuals.LABELS.no, inline: true },
          { name: "Gestionable", value: role.editable ? visuals.LABELS.yes : visuals.LABELS.no, inline: true },
          { name: "Creado", value: visuals.formatDate(role.createdAt), inline: true },
          { name: "Permisos clave", value: perms.length ? perms.join(", ") : "Ninguno de los clave", inline: false },
        ],
      })
    );
  },
};
