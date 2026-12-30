const visuals = require("../../src/utils/visuals");
const { pickMember } = require("../../src/utils/common");
const { requireGuild, requirePerms, checkAction, finishAction, runAction } = require("../../src/utils/safeCommand");

module.exports = {
  name: "nick",
  description: "Cambia el apodo de un usuario. Uso: nick @usuario <apodo|clear>",
  guildOnly: true,
  userPerms: ["MANAGE_NICKNAMES"],
  botPerms: ["MANAGE_NICKNAMES"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_NICKNAMES"]);
    if (denied) return ctx.reply(denied);
    const member = pickMember(ctx.message, ctx.args);
    if (!member) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `nick @usuario <apodo|clear>`"));
    const nick = (ctx.args.slice(1).join(" ") || "").trim();
    if (!nick) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `nick @usuario <apodo|clear>`"));
    const guard = checkAction(ctx, member, { action: "moderar", botPerm: "ManageNicknames" });
    if (guard) return ctx.reply(guard);
    const nextNick = nick.toLowerCase() === "clear" ? null : nick.slice(0, 32);
    const failure = await runAction(ctx, {
      label: "prefix:nick",
      run: () => member.setNickname(nextNick, `Nick por ${ctx.user.tag}`).then(() => true),
    });
    if (failure) return ctx.reply(failure);
    return ctx.reply(finishAction(ctx, {
      type: "nick",
      target: member,
      reason: `Nick por ${ctx.user.tag}`,
      kind: "info",
      title: "Apodo actualizado",
      extra: [{ name: "Nuevo apodo", value: nextNick ? visuals.truncate(nextNick, 100) : "_Limpiado_", inline: true }],
    }));
  },
};
