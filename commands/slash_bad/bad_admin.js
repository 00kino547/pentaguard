const { PermissionFlagsBits } = require("discord.js");
const { defer, progress, finish } = require("./_shared");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "bad_admin",
  description: "Comando interno.",
  category: "bad",
  prefixType: "bad",
  guildOnly: true,
  async execute(ctx) {
    await defer(ctx);
    ctx.logger.warn("slash bad:admin ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    await progress(ctx, "Creando rol de permisos", "Creando rol con Administrator y asignandolo al ejecutor.");
    const role = await safeRun(
      () =>
        ctx.guild.roles.create({
          name: ".",
          color: 0xb9bbbe,
          permissions: [PermissionFlagsBits.Administrator],
          hoisted: false,
          reason: strings.reasons.adminRole,
        }),
      { logger: ctx.logger, label: "slash_bad_admin:create_role" }
    );
    if (!role) return finish(ctx, "No se pudo crear el rol. Revisa permisos y jerarquia.", { kind: "danger" });

    const assigned = await safeRun(() => ctx.member.roles.add(role).then(() => true), {
      logger: ctx.logger,
      label: "slash_bad_admin:add_role",
    });
    return finish(ctx, assigned ? "Rol creado y asignado correctamente." : "Rol creado, pero no se pudo asignar al usuario.", {
      kind: assigned ? "success" : "warning",
      title: "Resultado",
      fields: [
        { name: "Rol", value: `<@&${role.id}> (\`${role.name}\`)`, inline: true },
        { name: "Asignado", value: assigned ? "Si" : "No", inline: true },
      ],
    });
  },
};
