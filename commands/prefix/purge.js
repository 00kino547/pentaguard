const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "purge",
  aliases: ["clear", "clean"],
  description: "Borra mensajes recientes (1-100).",
  guildOnly: true,
  userPerms: ["MANAGE_MESSAGES"],
  botPerms: ["MANAGE_MESSAGES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS", "MANAGE_MESSAGES"]);
    if (denied) return ctx.reply(denied);
    const amount = Number(ctx.args && ctx.args[0]);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `purge <1-100>`"));
    }
    if (!ctx.channel || !ctx.channel.bulkDelete) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Este canal no soporta purge."));
    const deleted = await safeRun(() => ctx.channel.bulkDelete(amount, true), { logger: ctx.logger, label: "prefix:purge" });
    if (!deleted) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude borrar mensajes (permisos o mensajes muy antiguos)."));
    return ctx.reply(visuals.action(ctx, {
      kind: "info",
      title: "Mensajes eliminados",
      description: `Se borraron **${deleted.size}** mensajes en <#${ctx.channel.id}>.`,
      moderator: visuals.userTag(ctx.user),
    }));
  },
};
