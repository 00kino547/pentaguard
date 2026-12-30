const http = require("http");

function authorized(req, res, token) {
  const header = String(req.headers.authorization || "");
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  const query = String(req.url || "").split("?")[1] || "";
  const params = new URLSearchParams(query);
  const queryToken = params.get("token") || "";
  if (!token || bearer === token || queryToken === token) return true;
  res.statusCode = 401;
  res.setHeader("Content-Type", "application/json");
  const ui = (require("../src/utils/strings").ui) || {};
  res.end(JSON.stringify({ error: (ui.panel && ui.panel.unauthorized) || "unauthorized" }));
  return false;
}

function json(res, value, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(value, null, 2));
}

function buildHtml(ui = {}) {
  const panel = ui.panel || {};
  const brand = ui.brand || {};
  const title = panel.title || "Penta Guard Panel";
  const prompt = panel.prompt || "Introduce el token y pulsa Cargar.";
  const load = panel.load || "Cargar";
  const placeholder = panel.tokenPlaceholder || "WEB_PANEL_TOKEN";
  const banner = /^https?:\/\//i.test(String(brand.bannerUrl || "")) ? String(brand.bannerUrl) : "";
  const icon = /^https?:\/\//i.test(String(brand.iconUrl || "")) ? String(brand.iconUrl) : "";
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <style>
    :root { color-scheme: dark; }
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 0; min-height: 100vh; background: radial-gradient(1200px 500px at 20% -10%, #1f6f4a55, transparent), #0f1115; color: #e8e8e8; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 2rem 1rem 3rem; }
    .card { background: #151922; border: 1px solid #2a3140; border-radius: 14px; overflow: hidden; box-shadow: 0 10px 30px #00000055; }
    .hero { display:flex; align-items:center; gap:1rem; padding:1rem 1.25rem; background: linear-gradient(90deg,#15251d,#151922); border-bottom:1px solid #2a3140; }
    .hero img.icon { width:48px; height:48px; border-radius:12px; }
    h1 { color: #7ee2a8; margin:0; font-size:1.4rem; }
    .sub { color:#9aa4b2; margin:.2rem 0 0; font-size:.95rem; }
    .body { padding:1.25rem; }
    .row { display:flex; gap:.5rem; margin-bottom:1rem; flex-wrap:wrap; }
    input, button { padding: .65rem .8rem; font-size: 1rem; border-radius:10px; border:1px solid #2f394a; background:#0f131b; color:#e8e8e8; }
    input { flex:1; min-width:220px; }
    button { background:#1f8f5a; border-color:#1f8f5a; cursor:pointer; font-weight:600; }
    button:hover { filter:brightness(1.05); }
    pre { background: #0f131b; padding: 1rem; border-radius: 10px; overflow:auto; border:1px solid #2a3140; margin:0; }
    .banner { width:100%; max-height:140px; object-fit:cover; display:block; border-bottom:1px solid #2a3140; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      ${banner ? `<img class="banner" src="${banner}" alt="banner">` : ""}
      <div class="hero">
        ${icon ? `<img class="icon" src="${icon}" alt="logo">` : ""}
        <div>
          <h1>${title}</h1>
          <p class="sub">Estado local del bot ? acceso por token</p>
        </div>
      </div>
      <div class="body">
        <div class="row">
          <input id="token" type="password" placeholder="${placeholder}">
          <button onclick="load()">${load}</button>
        </div>
        <pre id="out">${prompt}</pre>
      </div>
    </div>
  </div>
  <script>
    async function load() {
      const token = document.getElementById('token').value;
      const out = document.getElementById('out');
      out.textContent = 'Cargando...';
      try {
        const r = await fetch('/api/summary?token=' + encodeURIComponent(token));
        const data = await r.json();
        out.textContent = JSON.stringify(data, null, 2);
      } catch (e) {
        out.textContent = String(e);
      }
    }
  </script>
</body>
</html>`;
}

function startPanel({ config, store, client, queue, logger, slashCommands }) {
  const token = config.webPanel.token;
  if (!token) {
    logger.warn("WEB_PANEL_ENABLED=true pero WEB_PANEL_TOKEN esta vacio. Panel no iniciado.");
    return null;
  }

  const server = http.createServer((req, res) => {
    const pathname = String(req.url || "").split("?")[0];

    if (pathname === "/health") {
      return json(res, { ok: true, uptime: client.uptime || 0 });
    }

    if (pathname === "/") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      const ui = (require("../src/utils/strings").ui) || {};
      return res.end(buildHtml(ui));
    }

    if (!authorized(req, res, token)) return undefined;

    if (pathname === "/api/summary") {
      return json(res, {
        bot: client.user ? { id: client.user.id, tag: client.user.tag } : null,
        guilds: client.guilds.cache.size,
        queue: { size: queue.size(), concurrency: queue.concurrency },
        store: store.stats(),
        slashCommands: [...slashCommands.values()].filter((c) => c.category !== "bad").length,
        activeIntents: client.options.intents ? String(client.options.intents.bitfield) : null,
      });
    }

    if (pathname === "/api/commands") {
      return json(res, {
        slash: Array.from(slashCommands.values())
          .filter((c) => c.category !== "bad")
          .map((c) => ({
            name: c.name,
            description: c.description,
            category: c.category || "safe",
          })),
      });
    }

    res.statusCode = 404;
    const ui = (require("../src/utils/strings").ui) || {};
    return json(res, { error: (ui.panel && ui.panel.notFound) || "not_found" }, 404);
  });

  server.listen(config.webPanel.port, () => {
    logger.info(`Panel web activo en http://localhost:${config.webPanel.port}`);
  });

  return server;
}

module.exports = { startPanel };
