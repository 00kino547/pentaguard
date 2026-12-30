const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

const MAX_CHANNELS = 50;

function textChannels(guild) {
  return Array.from(guild.channels.cache.values())
    .filter((c) => c.type === ChannelType.GuildText && c.manageable)
    .slice(0, MAX_CHANNELS);
}

module.exports = {
  name: "lockall",
  description: "Bloquea hasta 50 canales de texto con snapshot de permisos.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  options: [
    { name: "dry_run", description: "Simular sin modificar", type: 5, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const dryRun = Boolean(ctx.getBoolean("dry_run", false));
    const channels = textChannels(ctx.guild);
    if (channels.length === 0) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No hay canales gestionables."));
    await ctx.defer({ flags: 64 }).catch(() => null);

    if (dryRun) {
      return ctx.reply(visuals.info(ctx, visuals.TITLES.dryRun, `Se bloquearian **${channels.length}** canales. No se cambio nada.`, {
        ephemeral: true,
        banner: false,
      }));
    }

    const snapshot = {};
    let ok = 0;
    let failed = 0;
    for (const channel of channels) {
      const overwrite = channel.permissionOverwrites.cache.get(ctx.guild.roles.everyone.id);
      snapshot[channel.id] = overwrite
        ? { allow: String(overwrite.allow.bitfield), deny: String(overwrite.deny.bitfield) }
        : null;
      const result = await safeRun(
        () => channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: false }, { reason: `Lockall por ${ctx.user.tag}` }),
        { logger: ctx.logger, label: `slash:lockall:${channel.id}`, timeoutMs: 5000 }
      );
      if (result === null) failed += 1;
      else ok += 1;
    }
    ctx.store.setChannelLockSnapshot(ctx.guild.id, snapshot);
    const record = ctx.store.addCase(ctx.guild.id, {
      type: "lockall",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Bloqueo masivo: ${ok} canales`,
      extra: { ok, failed },
    });

    return ctx.reply(visuals.action(ctx, {
      kind: "warning",
      title: "Bloqueo masivo completado",
      moderator: visuals.userTag(ctx.user),
      caseId: record.id,
      extra: [
        { name: "Bloqueados", value: visuals.inlineCode(ok), inline: true },
        { name: "Fallidos", value: visuals.inlineCode(failed), inline: true },
      ],
    }));
  },
};
