module.exports = {
  name: "ping",
  aliases: ["latencia"],
  description: "Muestra la latencia del bot.",
  guildOnly: false,
  async execute(ctx) {
    const started = Date.now();
    const msg = await ctx.reply("Ping...");
    const api = Math.round(ctx.client.ws.ping);
    const rtt = Date.now() - started;
    const text = `Pong! API: ${api}ms | RTT: ${rtt}ms`;
    if (msg && msg.edit) {
      try { await msg.edit(text); return msg; } catch (_) { /* fallback */ }
    }
    return ctx.reply(text);
  },
};
