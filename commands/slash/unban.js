const visuals = require("../../src/utils/visuals");
const { getUser, safeRun } = require("../../src/utils/apiSafe");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "unban",
  description: "Desbanea un usuario por ID.",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  options: [
    { name: "id", description: "ID del usuario", type: 3, required: true },
    { name: "razon", description: "Razon", type: 3, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const id = String(ctx.getString("id", true) || "").replace(/[<@!>]/g, "").trim();
    if (!/^\d{17,20}$/.test(id)) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "ID de usuario invalido."));
    }
    const reason = String(ctx.getString("razon") || `Unban por ${ctx.user.tag}`).slice(0, 1000);
    const user = await getUser(ctx.client, id, { logger: ctx.logger });
    const ok = await safeRun(() => ctx.guild.members.unban(id, reason).then(() => true), {
      logger: ctx.logger,
      label: "slash:unban",
    });
    if (!ok) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude desbanear ese ID."));

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "unban",
      userId: id,
      userTag: user ? user.tag : null,
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason,
    });
    ctx.store.addModlog(ctx.guild.id, {
      type: "unban",
      caseId: record.id,
      userId: id,
      moderatorId: ctx.user.id,
      reason,
      ts: record.ts,
    });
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
