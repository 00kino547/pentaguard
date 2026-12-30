const visuals = require("../../src/utils/visuals");
const { getUser, safeRun } = require("../../src/utils/apiSafe");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "unban",
  description: "Desbanea un usuario por ID.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  botPerms: ["BAN_MEMBERS"],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const id = String((ctx.args && ctx.args[0]) || "").replace(/[<@!>]/g, "").trim();
    if (!/^\d{17,20}$/.test(id)) return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "Uso: `unban <id> [razon]`"));
    const reason = (ctx.args || []).slice(1).join(" ").trim() || `Unban por ${ctx.user.tag}`;
    const user = await getUser(ctx.client, id, { logger: ctx.logger });
    const ok = await safeRun(() => ctx.guild.members.unban(id, reason).then(() => true), { logger: ctx.logger, label: "prefix:unban" });
    if (!ok) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude desbanear ese ID."));
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "unban",
      userId: id,
      userTag: user ? user.tag : null,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
    });
    ctx.store.addModlog(ctx.guild.id, { type: "unban", caseId: record.id, userId: id, moderatorId: ctx.user.id, reason, ts: record.ts });
    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Usuario desbaneado",
      target: user ? visuals.userTag(user) : visuals.inlineCode(id),
      moderator: visuals.userTag(ctx.user),
      reason,
      caseId: record.id,
    }));
  },
};
