const { ChannelType } = require("discord.js");
const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");

module.exports = {
  name: "automodwhitelist",
  description: "Exime roles o canales del auto-mod.",
  guildOnly: true,
  userPerms: ["MANAGE_GUILD"],
  options: [
    { name: "accion", description: "add o remove", type: 3, required: true, choices: [{ name: "add", value: "add" }, { name: "remove", value: "remove" }] },
    { name: "tipo", description: "role o channel", type: 3, required: true, choices: [{ name: "role", value: "role" }, { name: "channel", value: "channel" }] },
    { name: "objetivo", description: "Rol o canal exento", type: 3, required: true },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["MANAGE_GUILD"]);
    if (denied) return ctx.reply(denied);
    const action = String(ctx.getString("accion", true));
    const tipo = String(ctx.getString("tipo", true));
    const id = String(ctx.getString("objetivo", true) || "").replace(/[<@&#>]/g, "").trim();
    if (!/^\d{17,20}$/.test(id)) {
      return ctx.reply(visuals.deny(ctx, visuals.TITLES.denied, "ID invalido."));
    }
    const cfg = ctx.store.getAutomod(ctx.guild.id);
    const key = tipo === "role" ? "whitelistRoles" : "whitelistChannels";
    const list = new Set((cfg[key] || []).map(String));
    if (action === "add") list.add(id);
    else list.delete(id);
    ctx.store.setAutomod(ctx.guild.id, { [key]: Array.from(list) });
    ctx.store.addAudit(ctx.guild.id, { type: "automod_whitelist", by: ctx.user.id, byTag: ctx.user.tag, action, tipo, id });

    return ctx.reply(
      visuals.success(ctx, "Whitelist actualizada", `${tipo === "role" ? "Rol" : "Canal"} ${action === "add" ? "agregado" : "removido"} de la whitelist.`, {
        ephemeral: true,
        fields: [{ name: "ID", value: visuals.inlineCode(id), inline: true }, { name: "Total", value: visuals.inlineCode(list.size), inline: true }],
      })
    );
  },
};
