const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "unlock",
  description: "Desbloquea el canal para @everyone.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const failure = await runAction(ctx, {
      label: "slash:unlock",
      run: () => ctx.channel.permissionOverwrites.edit(
        ctx.guild.roles.everyone,
        { SendMessages: null },
        { reason: `Unlock por ${ctx.user.tag}` }
      ),
    });
    if (failure) return ctx.reply(failure);
    return ctx.reply(
      visuals.action(ctx, {
        kind: "success",
        title: "Canal desbloqueado",
        description: `<#${ctx.channel.id}> vuelve a permitir mensajes a @everyone.`,
        moderator: visuals.userTag(ctx.user),
      })
    );
  },
};
