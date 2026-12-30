const { MessageFlags } = require("discord.js");
const { t } = require("../../src/utils/i18n");
const visuals = require("../../src/utils/visuals");

function serializeOverwrites(overwrites) {
  if (!overwrites || !overwrites.cache) return [];
  return overwrites.cache.map((o) => ({
    id: o.id,
    type: o.type,
    allow: String(o.allow.bitfield),
    deny: String(o.deny.bitfield),
  }));
}

module.exports = {
  name: "backup",
  description: "Crea un backup de canales y roles. Solo owners.",
  ownerOnly: true,
  guildOnly: true,
  async execute(ctx) {
    await ctx.defer({ flags: MessageFlags.Ephemeral });
    const guild = ctx.guild;
    const channels = guild.channels.cache.map((channel) => ({
      name: channel.name,
      type: channel.type,
      position: channel.position || 0,
      topic: channel.topic || null,
      parentId: channel.parentId || null,
      parentName: channel.parent ? channel.parent.name : null,
      nsfw: Boolean(channel.nsfw),
      overwrites: serializeOverwrites(channel.permissionOverwrites),
    }));
    const roles = guild.roles.cache
      .filter((role) => role.id !== guild.id)
      .map((role) => ({
        name: role.name,
        color: role.color,
        hoist: role.hoist,
        mentionable: role.mentionable,
        permissions: String(role.permissions.bitfield),
        position: role.position,
      }));

    const backup = ctx.store.addBackup(guild.id, {
      by: ctx.user.id,
      byTag: ctx.user.tag,
      channels,
      roles,
    });
    ctx.store.addAudit(guild.id, {
      type: "backup",
      by: ctx.user.id,
      byTag: ctx.user.tag,
      backupId: backup.id,
    });

    return ctx.reply(
      visuals.success(ctx, "Backup guardado", t("backupDone", backup.id), {
        ephemeral: true,
        fields: [
          { name: "ID", value: visuals.inlineCode(backup.id), inline: true },
          { name: "Canales", value: visuals.inlineCode(channels.length), inline: true },
          { name: "Roles", value: visuals.inlineCode(roles.length), inline: true },
        ],
      })
    );
  },
};
