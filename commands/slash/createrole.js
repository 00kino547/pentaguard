const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "createrole",
  description: "Crea un rol gestionable con nombre, color y permisos opcionales.",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  options: [
    { name: "nombre", description: "Nombre del rol", type: 3, required: true },
    { name: "color", description: "Color hexadecimal (ej. #5865F2)", type: 3, required: false },
    { name: "permisos", description: "Permisos separados por coma (ej. ManageMessages,KickMembers)", type: 3, required: false },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_ROLES"]);
    if (denied) return ctx.reply(denied);
    const nombre = String(ctx.getString("nombre", true) || "").trim().slice(0, 100);
    const colorRaw = String(ctx.getString("color", false) || "").trim();
    const color = colorRaw ? Number(colorRaw.replace(/^#/, ""), 16) : 0;
    if (!Number.isInteger(color) || color < 0 || color > 0xffffff) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Color invalido. Usa #RRGGBB."));
    }
    const permisos = String(ctx.getString("permisos", false) || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const reason = String(ctx.getString("razon") || `Creado por ${ctx.user.tag}`).slice(0, 1000);

    const role = await safeRun(
      () => ctx.guild.roles.create({ name: nombre, color, permissions: permisos, reason }),
      { logger: ctx.logger, label: "slash:createrole", timeoutMs: 10_000 }
    );
    if (!role) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude crear el rol."));

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "createrole",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
      extra: { roleId: role.id, roleName: role.name },
    });
    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Rol creado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [
        { name: "Rol", value: role.toString(), inline: true },
        { name: "Color", value: visuals.inlineCode(`#${role.hexColor}`), inline: true },
      ],
    }));
  },
};
