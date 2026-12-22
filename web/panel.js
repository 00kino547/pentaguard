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
  res.end(JSON.stringify({ error: "unauthorized" }));
  return false;
}

function json(res, value, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(value, null, 2));
}

const HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Penta Guard Panel</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2rem; background: #0f1115; color: #e8e8e8; }
    h1 { color: #2ecc71; }
    input, button { padding: .5rem; font-size: 1rem; }
    pre { background: #171a21; padding: 1rem; border-radius: 8px; overflow:auto; }
    .row { display:flex; gap:.5rem; margin-bottom:1rem; }
  </style>
</head>
<body>
  <h1>Penta Guard Panel</h1>
  <div class="row">
    <input id="token" type="password" placeholder="WEB_PANEL_TOKEN">
    <button onclick="load()">Cargar</button>
  </div>
  <pre id="out">Introduce el token y pulsa Cargar.</pre>
  <script>
    async function load() {
      const token = document.getElementById('token').value;
      const out = document.getElementById('out');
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
      return res.end(HTML);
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
    return json(res, { error: "not_found" }, 404);
  });

  server.listen(config.webPanel.port, () => {
    logger.info(`Panel web activo en http://localhost:${config.webPanel.port}`);
  });

  return server;
}

module.exports = { startPanel };
