const { ChannelType, PermissionFlagsBits } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

module.exports = {
  name: "nukechannel",
  description: "Recrea solo el canal actual preservando categoria, topic y permisos.",
  guildOnly: true,
  userPerms: ["MANAGE_CHANNELS"],
  options: [
    { name: "dry_run", description: "Simular sin recrear", type: 5, required: false },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_CHANNELS"]);
    if (denied) return ctx.reply(denied);
    const channel = ctx.channel;
    if (!channel || channel.type !== ChannelType.GuildText || !channel.deletable) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Solo se puede recrear un canal de texto gestionable."));
    }
    const perms = ctx.guild.members.me && ctx.guild.members.me.permissions;
    if (perms && !perms.has(PermissionFlagsBits.ManageChannels)) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "Me falta el permiso MANAGE_CHANNELS."));
    }

    if (Boolean(ctx.getBoolean("dry_run", false))) {
      return ctx.reply(visuals.info(ctx, visuals.TITLES.dryRun, `Se recrearia <#${channel.id}> conservando categoria, topic, slowmode y overwrites.`, {
        ephemeral: true,
        banner: false,
      }));
    }

    await ctx.defer({ flags: 64 }).catch(() => null);

    const overwrites = channel.permissionOverwrites.cache.map((o) => ({
      id: o.id,
      type: o.type,
      allow: o.allow.bitfield,
      deny: o.deny.bitfield,
    }));
    const created = await safeRun(
      () => ctx.guild.channels.create({
        name: channel.name,
        type: ChannelType.GuildText,
        parent: channel.parentId || undefined,
        topic: channel.topic || undefined,
        nsfw: Boolean(channel.nsfw),
        rateLimitPerUser: channel.rateLimitPerUser || 0,
        position: channel.rawPosition || 0,
        permissionOverwrites: overwrites,
        reason: `Nukechannel por ${ctx.user.tag}`,
      }),
      { logger: ctx.logger, label: "slash:nukechannel:create", timeoutMs: 10_000 }
    );
    if (!created) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude crear el canal de reemplazo."));

    const record = ctx.store.addCase(ctx.guild.id, {
      type: "nukechannel",
      moderatorId: ctx.user.id,
      moderatorTag: ctx.user.tag,
      reason: `Canal recreado: #${channel.name}`,
      extra: { oldChannelId: channel.id, newChannelId: created.id },
    });

    const deleted = await safeRun(() => channel.delete(`Nukechannel por ${ctx.user.tag}`), {
      logger: ctx.logger,
      label: "slash:nukechannel:delete",
      timeoutMs: 10_000,
    });
    if (deleted === null) {
      return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, `Canal de reemplazo creado (<#${created.id}>), pero no pude borrar el original.`));
    }

    // Canal original borrado: reportar en el nuevo canal.
    await safeRun(
      () => created.send(visuals.action({ guild: ctx.guild, user: ctx.user }, {
        kind: "warning",
        title: "Canal recreado",
        description: `Este canal reemplaza a \`#${channel.name}\`. Categoria, topic y permisos conservados.`,
        moderator: visuals.userTag(ctx.user),
        caseId: record.id,
      })),
      { logger: ctx.logger, label: "slash:nukechannel:report" }
    );
    if (ctx.interaction && typeof ctx.deleteReply === "function") await ctx.deleteReply().catch(() => null);
    return null;
  },
};
