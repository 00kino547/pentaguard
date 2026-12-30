const { ChannelType, MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const { safeRun } = require("../../src/utils/apiSafe");
const visuals = require("../../src/utils/visuals");

function convertOverwrites(overwrites) {
  if (!Array.isArray(overwrites)) return [];
  return overwrites
    .filter((o) => o && o.id)
    .map((o) => ({ id: o.id, type: o.type, allow: o.allow || "0", deny: o.deny || "0" }));
}

module.exports = {
  name: "restore",
  description: "Restaura un backup de canales y roles. Solo owners.",
  ownerOnly: true,
  guildOnly: true,
  options: [
    { name: "id", description: "ID del backup. Vacio = el mas reciente.", type: 3, required: false },
  ],
  async execute(ctx) {
    await ctx.defer({ flags: MessageFlags.Ephemeral });
    const id = ctx.getString("id");
    const backup = id
      ? ctx.store.getBackup(ctx.guild.id, id)
      : ctx.store.getLatestBackup(ctx.guild.id);
    if (!backup) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, t("noBackup")));

    let rolesCreated = 0;
    for (const role of backup.roles || []) {
      if (ctx.guild.roles.cache.some((r) => r.name === role.name)) continue;
      const ok = await safeRun(
        () => ctx.guild.roles.create({
          name: role.name,
          color: role.color || 0,
          hoist: Boolean(role.hoist),
          mentionable: Boolean(role.mentionable),
          permissions: role.permissions || "0",
          reason: `restore ${backup.id}`,
        }).then(() => true),
        { logger: ctx.logger, label: `restore:role:${role.name}` }
      );
      if (ok) rolesCreated += 1;
    }

    let channelsCreated = 0;
    for (const channel of backup.channels || []) {
      const parent = channel.parentName
        ? ctx.guild.channels.cache.find((c) => c.name === channel.parentName && c.type === ChannelType.GuildCategory)
        : null;
      if (ctx.guild.channels.cache.some((c) => c.name === channel.name && c.type === channel.type)) continue;
      const created = await safeRun(
        () => ctx.guild.channels.create({
          name: channel.name,
          type: channel.type,
          parent: parent ? parent.id : undefined,
          topic: channel.topic || undefined,
          nsfw: Boolean(channel.nsfw),
          permissionOverwrites: convertOverwrites(channel.overwrites),
        }),
        { logger: ctx.logger, label: `restore:channel:${channel.name}` }
      );
      if (created) channelsCreated += 1;
    }

    ctx.store.addAudit(ctx.guild.id, {
      type: "restore",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      backupId: backup.id,
      rolesCreated,
      channelsCreated,
    });

    return ctx.reply(
      visuals.success(ctx, "Restore completado", t("restoreDone", backup.id), {
        ephemeral: true,
        fields: [
          { name: "Backup", value: visuals.inlineCode(backup.id), inline: true },
          { name: "Roles creados", value: visuals.inlineCode(rolesCreated), inline: true },
          { name: "Canales creados", value: visuals.inlineCode(channelsCreated), inline: true },
        ],
      })
    );
  },
};
