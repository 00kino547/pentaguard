const visuals = require("../../src/utils/visuals");
const { requireGuild, requirePerms } = require("../../src/utils/safeCommand");
const { safeRun } = require("../../src/utils/apiSafe");

const PAGE_SIZE = 20;

module.exports = {
  name: "banlist",
  description: "Lista los usuarios baneados del servidor (paginado).",
  guildOnly: true,
  userPerms: ["BAN_MEMBERS"],
  options: [
    { name: "pagina", description: "Pagina (1-20)", type: 4, required: false, min_value: 1, max_value: 20 },
  ],
  async execute(ctx) {
    const denied = (await requireGuild(ctx)) || requirePerms(ctx, ["BAN_MEMBERS"]);
    if (denied) return ctx.reply(denied);
    const page = Math.max(1, Math.min(20, Number(ctx.getInteger("pagina", false)) || 1));
    await ctx.defer({ flags: 64 }).catch(() => null);
    const bans = await safeRun(() => ctx.guild.bans.fetch({ limit: 100 }), {
      logger: ctx.logger,
      label: "slash:banlist",
      timeoutMs: 10_000,
    });
    if (!bans) return ctx.reply(visuals.fail(ctx, visuals.TITLES.error, "No pude leer la lista de baneos."));
    const all = Array.from(bans.values());
    const slice = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const totalPages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
    return ctx.reply(
      visuals.info(ctx, "Lista de baneos", `**${all.length}** usuarios baneados · Pagina ${page}/${totalPages}.`, {
        ephemeral: true,
        banner: false,
        fields: slice.length
          ? slice.map((b) => ({
              name: b.user ? b.user.tag : b.user_id || visuals.LABELS.unknown,
              value: `${visuals.inlineCode(b.user ? b.user.id : b.user_id)} · ${visuals.truncate(b.reason || visuals.LABELS.none, 180)}`,
            }))
          : [{ name: "Sin resultados", value: "No hay baneos en esta pagina." }],
      })
    );
  },
};
