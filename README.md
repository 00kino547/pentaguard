# Penta Guard Bot

Bot de Discord basado en `discord.js` v14.

## Incluye
- Comandos seguros por prefijo (`!` por defecto) y slash commands (`/`)
- Comandos destructivos por prefijo `ñ:` y, opcionalmente, slash `/bad_*`
- Backup/restore de canales y roles (solo owners)
- Tickets, reportes, encuestas, recordatorios y roles temporales
- Auto-mod configurable con auditoría
- Panel web local con token
- Cola de tareas con reintentos para reducir rate limits
- Cooldown + rate limit por usuario, con whitelist de owners
- Persistencia JSON con limpieza periódica
- Logs en consola y en archivos (`logs/`)
- Soporte `.env` (dotenv)
- i18n básico (`es` / `en`)
- Docker, PM2 y CI listos

## Requisitos
- Node.js 18+
- Token de bot de Discord
- Para slash commands: invita la app con el scope `applications.commands`

## Configuración
`.env` es la única fuente de configuración. Pon tu token y ajusta lo que necesites. `.env.example` es solo la plantilla.

Opciones nuevas:

```env
LANGUAGE=es
AUDIT_CHANNEL_ID=
AUTOMOD_ENABLED=true
AUTOMOD_KEYWORDS=
AUTOMOD_MAX_MENTIONS=8
AUTOMOD_MAX_MESSAGES_PER_SECOND=8
WEB_PANEL_ENABLED=false
WEB_PANEL_PORT=3000
WEB_PANEL_TOKEN=
JOBS_INTERVAL_MS=30000
PASSIVE_GUILD_IDS=
ONLY_SAFE_GUILD_IDS=
```

Registro de slash commands:

- Global: siempre, para todos los servidores donde invite al bot.
- Guild: instantáneo en el servidor de `GUILD_ID`.
- Ambos usan la misma definición. Si falla uno, el otro sigue.

Para activar comandos destructivos como slash:

```env
ENABLE_BAD_SLASH_COMMANDS=true
```

Si `SAFE_MODE=true` o `DISABLE_BAD_COMMANDS=true`, los `/bad_*` no se registran.

## Uso
```bash
npm install
npm start
```

En Windows también:

```bat
start.bat
```

Con PM2:

```bash
pm2 start ecosystem.config.js
```

Con Docker:

```bash
docker compose up -d --build
```

## Comandos seguros (`!` y `/`)
- Utilidad: `help`, `ping`, `uptime`, `botinfo`, `serverinfo`, `userinfo`, `avatar`, `membercount`, `health`, `queue`, `invite`
- Moderación: `say`, `purge`, `kick`, `ban`, `unban`, `slowmode`, `lock`, `unlock`, `role`, `nick`, `warn`, `warnings`, `clearwarnings`, `temprole`
- Sistema: `backup`, `restore`, `ticket`, `report`, `poll`, `remind`, `automod`, `automodkeyword`, `automodlist`, `dryrun`, `setreportchannel`, `invite`

### Permisos
- `/backup` y `/restore`: solo owners.
- `/invite`: muestra link de invitación con scopes y permisos.
- `/setreportchannel`: lo configura quien tenga `MANAGE_GUILD` en ese servidor.
- `/automod*`: requieren `MANAGE_GUILD`.
- No hay comando `/audit`. Los registros se publican automáticamente en `AUDIT_CHANNEL_ID`.
- `/temprole`: requiere `MANAGE_ROLES`.
- `/ticket`: crea canal privado; botón para cerrar.
- `/report`: envía embed solo al canal configurado por `/setreportchannel`. Sin canal, guarda en modlog y avisa efímero.
- `/dryrun`: solo owners; simula acciones bulk sin ejecutarlas.

## Comandos destructivos

Con `ENABLE_BAD_SLASH_COMMANDS=true`:

```text
/bad_help /bad_start /bad_nuke /bad_spam /bad_bypass /bad_fuck
/bad_admin /bad_createrol /bad_deleterol /bad_server /bad_off
```

Con prefijo:

```text
ñ:help ñ:start ñ:nuke ñ:spam ñ:bypass ñ:fuck
ñ:admin ñ:createrol ñ:deleterol ñ:server ñ:off
```

- `/bad_*`: respuestas efímeras, solo las ve quien ejecuta.
- `ñ:*`: silenciosos en chat; borran el mensaje de invocación y escriben solo en logs.

## Registros de acciones (audit)

No hay comando para verlos. El bot publica automáticamente un embed por acción en el canal configurado con:

```env
AUDIT_CHANNEL_ID=id_del_canal
```

Ese canal debe ser privado si no quieres que lo vea todo el mundo. Además, el historial se guarda en `data/db.json`.

No son los logs de consola. Los logs de consola/archivo están en `logs/bot-YYYY-MM-DD.log` y son diagnóstico técnico del proceso.

## Panel web

Ya está activado y con token generado en `.env`. Si quieres otro token:

```env
WEB_PANEL_ENABLED=true
WEB_PANEL_TOKEN=cambia-este-token
```

Abre:

```text
http://localhost:3000
```

El token va en el campo o como `?token=...`. Endpoints:

- `/health`
- `/api/summary`
- `/api/commands`

## Modos por Guild ID

Ambos modos usan IDs de servidor, separados por coma o espacio.

### Pasivo (`PASSIVE_GUILD_IDS`)

```env
PASSIVE_GUILD_IDS=1564673931137257634
```

- Sí funcionan comandos normales `!` y `/`.
- Sí funcionan botones de tickets y encuestas.
- Sí corre auto-mod.
- Del bloque interno, solo funciona `ñ:help` (respuesta privada por DM).
- Resto de `ñ:*` y `/bad_*`: ignorados en silencio, con log.

### Only-safe (`ONLY_SAFE_GUILD_IDS`)

Igual que pasivo, pero sin `ñ:help`:

```env
ONLY_SAFE_GUILD_IDS=1564673931137257634
```

- Comandos normales, botones y auto-mod: activos.
- Ningún comando `ñ:*` ni `/bad_*`, incluido `ñ:help`.

Si un guild está en ambas listas, `ONLY_SAFE_GUILD_IDS` gana.

## Intents y arranque
Si Discord devuelve `Used disallowed intents`, el bot consulta `/oauth2/applications/@me`, muestra los intents habilitados y arranca con intents reducidos si confirmas ENTER.

Sin `MessageContent`, los comandos por prefijo no funcionan. Los slash commands sí.

## Desarrollo

```bash
npm run check
npm test
```

## Notas
- Los logs se guardan en `logs/bot-YYYY-MM-DD.log`.
- La persistencia está en `data/db.json`.
- `.env`, `logs/` y `data/` están ignorados por git.

## Blacklist global (solo user IDs)

Opciones en .env:

- BLACKLIST_REMOTE_ENABLED=false (recomendado): offline, solo archivo local. Sin conexión externa.
- BLACKLIST_REMOTE_ENABLED=true: descarga URL principal y fallback GitHub; cada descarga actualiza el archivo local.
- La lista solo acepta user IDs de Discord (17-20 dígitos). Lo demás se ignora.
- Si el usuario está blacklisteado: se bloquean sus comandos y se le responde que contacte con soporte.
- BLACKLIST_BAN_ENABLED=true: además intenta banearlo en el guild.
- En comandos ñ:* o /bad_*: intenta banearlo directamente aunque BLACKLIST_BAN_ENABLED=false.
- URLs/archivo/timeout/contacto configurables por .env (ver .env.example).
