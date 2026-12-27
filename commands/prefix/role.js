const { safeRun } = require("../../src/utils/apiSafe");
const { pickMember, pickRole } = require("../../src/utils/common");

module.exports = {
  name: "role",
  description: "Agrega o quita un rol: role add/remove @usuario @rol",
  guildOnly: true,
  userPerms: ["MANAGE_ROLES"],
  botPerms: ["MANAGE_ROLES"],
  async execute(ctx) {
    const action = (ctx.args[0] || "").toLowerCase();
    if (!["add", "remove"].includes(action)) return ctx.reply("Uso: `role add|remove @usuario @rol`");

    const member = pickMember(ctx.message, ctx.args.slice(1));
    // Para rol, reparseamos desde args quitando la acción y el miembro mencionado por posición simple.
    const roleArgSource = ctx.message;
    let role = ctx.message.mentions.roles.size > 1 ? ctx.message.mentions.roles.last() : ctx.message.mentions.roles.first();
    if (!role) {
      // fallback: intenta por nombre/id en el resto del texto
      const raw = (ctx.args.slice(2).join(" ") || "").trim();
      if (raw) {
        const id = raw.replace(/[<@&>]/g, "");
        role = ctx.guild.roles.cache.get(id) || ctx.guild.roles.cache.find((r) => r.name.toLowerCase() === raw.toLowerCase());
      }
    }
    if (!member || !role) return ctx.reply("Uso: `role add|remove @usuario @rol`");
    if (!role.editable) return ctx.reply("No puedo gestionar ese rol (jerarquia/permisos).");

    try {
      if (action === "add") {
        const ok = await safeRun(() => member.roles.add(role, `Role add por ${ctx.user.tag}`).then(() => true), { logger: ctx.logger, label: "prefix:role:add" });
        if (!ok) return ctx.reply("No pude modificar roles.");
        return ctx.reply(`Rol agregado a ${member.user.tag}: ${role.name}`);
      }
      const ok = await safeRun(() => member.roles.remove(role, `Role remove por ${ctx.user.tag}`).then(() => true), { logger: ctx.logger, label: "prefix:role:remove" });
      if (!ok) return ctx.reply("No pude modificar roles.");
      return ctx.reply(`Rol quitado a ${member.user.tag}: ${role.name}`);
    } catch (error) {
      ctx.logger.error("role fallo", { error: error.message });
      return ctx.reply("No pude modificar roles.");
    }
  },
};
