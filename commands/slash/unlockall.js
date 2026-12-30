const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

const MAX_CHANNELS = 50;

module.exports = {
  name: "unlockall",
  description: "Desbloquea hasta 50 canales restaurando el snapshot de lockall.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  options: [
    { name: "dry_run", description: "Simular sin modificar", type: 5, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const dryRun = Boolean(ctx.getBoolean("dry_run", false));
    const channels = Array.from(ctx.guild.channels.cache.values())
      .filter((c) => c.type === ChannelType.GuildText && c.manageable)
      .slice(0, MAX_CHANNELS);
    const snapshot = ctx.store.getChannelLockSnapshot(ctx.guild.id);
    await ctx.defer({ flags: 64 }).catch(() => null);

    if (dryRun) {
      return ctx.reply(visuals.info(ctx, visuals.TITLES.dryRun, `Se restaurarian **${channels.length}** canales (${Object.keys(snapshot).length} con snapshot).`, {
        ephemeral: true,
        banner: false,
      }));
    }

    let ok = 0;
    let failed = 0;
    for (const channel of channels) {
      const snap = snapshot[channel.id];
      const run = snap
        ? () => channel.permissionOverwrites.edit(ctx.guild.roles.everyone, {
            allow: BigInt(snap.allow || "0"),
            deny: BigInt(snap.deny || "0"),
          }, { reason: `Unlockall restore por ${ctx.user.tag}` })
        : () => channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: null }, { reason: `Unlockall por ${ctx.user.tag}` });

      const result = await safeRun(run, { logger: ctx.logger, label: `slash:unlockall:${channel.id}`, timeoutMs: 5000 });
      if (result === null) failed += 1;
      else ok += 1;
    }
    ctx.store.setChannelLockSnapshot(ctx.guild.id, {});
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "unlockall",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Desbloqueo masivo: ${ok} canales`,
      extra: { ok, failed },
    });

    return ctx.reply(visuals.action(ctx, {
      kind: "success",
      title: "Desbloqueo masivo completado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [
        { name: "Restaurados", value: visuals.inlineCode(ok), inline: true },
        { name: "Fallidos", value: visuals.inlineCode(failed), inline: true },
      ],
    }));
  },
};
