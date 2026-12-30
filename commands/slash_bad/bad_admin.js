const { PermissionFlagsBits } = require("discord.js");
const { defer, finish } = require("./_shared");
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
    if (!role) return finish(ctx, "bad_admin fallo. Revisa logs.");

    await safeRun(() => ctx.member.roles.add(role), {
      logger: ctx.logger,
      label: "slash_bad_admin:add_role",
    });
    return finish(ctx, `bad_admin completado. Rol: ${role.name}.`);
  },
};
