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
- Utilidad: `help`, `ping`, `uptime`, `botinfo`, `serverinfo`, `userinfo`, `avatar`, `membercount`, `invites`, `invitetracker`, `health`, `queue`, `invite`
- Moderación: `say`, `purge`, `kick`, `ban`, `unban`, `slowmode`, `lock`, `unlock`, `role`, `nick`, `warn`, `warnings`, `clearwarnings`, `temprole`
- Sistema: `backup`, `restore`, `ticket`, `report`, `poll`, `remind`, `automod`, `automodkeyword`, `automodlist`, `dryrun`, `setreportchannel`, `invite`

### Invite tracker (safe, por guild)
- Funciona en cualquier guild (incluidos `PASSIVE_GUILD_IDS` y `ONLY_SAFE_GUILD_IDS`) cuando está activado en ese servidor. Por defecto viene desactivado por guild.
- Permiso para configurarlo: `MANAGE_GUILD` (`Gestionar servidor`), igual que `/automod`. Los owners tienen bypass.
- Consultas públicas (cualquier miembro del servidor):
  - `!invites [@usuario|ID]` / `/invites [usuario]`: usos, bajas, netas y quién invitó a ese miembro.
  - `!invites top` / `/invites top:true`: ranking top 10 de invitadores.
- Configuración:
  - `!invitetracker on [#canal]` / `!invitetracker off`
  - `!invitetracker channel #canal` (o ID; `channel off` quita el canal)
  - `!invitetracker status` / `!invitetracker reset`
  - `/invitetracker config enabled:true [channel:#canal]`
  - `/invitetracker channel [canal]` (vacío quita el canal) · `/invitetracker status` · `/invitetracker reset`
- Logs de entrada/salida: se publican como embed en el canal configurado con código usado, inviter y usos/netas. No van a `AUDIT_CHANNEL_ID` (ese canal solo recibe acciones de auditoría como cambios de config).
- Requisitos técnicos: intent `GuildInvites` (no privilegiado, ya incluido en los intents del bot) y permiso de bot **Gestionar servidor** (`ManageGuild`) para llamar a `guild.invites.fetch()`. Si falta `ManageGuild`, el tracker sigue activo pero marca origen como desconocido y avisa en consola.

### Permisos
- `/backup` y `/restore`: solo owners.
- `!invites` / `/invites`: sin permisos especiales, cualquiera en el servidor.
- `!invitetracker` / `/invitetracker`: requieren `MANAGE_GUILD`.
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

Opciones en `.env`:

- `BLACKLIST_REMOTE_ENABLED=true` (default/recomendado): consulta URL principal y, si falla, fallback de GitHub.
- `BLACKLIST_REMOTE_ENABLED=false`: offline, solo archivo local. Sin conexión externa.
- La lista solo acepta user IDs de Discord (17-20 dígitos). Lo demás se ignora.
- Si el usuario está blacklisteado: se bloquean sus comandos y se le responde que contacte con soporte.
- `BLACKLIST_BAN_ENABLED=true`: además intenta banearlo en el guild.
- En comandos `ñ:*` o `/bad_*`: intenta banearlo directamente aunque `BLACKLIST_BAN_ENABLED=false`.

### Verificación por hash, ETag y commits de GitHub

- **Hashes SHA-256 dobles**: calcula hash del contenido (`contentHash`, normalizando `\r\n`) y hash del conjunto de user IDs ordenados (`idsHash`).
- **ETag / If-None-Match y Last-Modified**: si el servidor responde `304 Not Modified` y el hash del archivo local coincide con el guardado, lo marca `not-modified` (actualizado, sin cambios). **No** lo trata como fallo, no llama al fallback y no reescribe el archivo.
- **Hash coincide en 200**: si descarga y el hash coincide con lo que ya tiene en local, no reescribe el archivo en disco (conserva `mtime`) y loguea `hash-match` / `ids-match`.
- **Para URLs de GitHub (`BLACKLIST_COMMIT_CHECK=true` por defecto)**:
  - Consulta `api.github.com/.../commits?path=...` (con ETag propio) para obtener el SHA del último commit que tocó la lista.
  - Si el commit y los hashes locales coinciden (`commit-match`), no descarga raw de nuevo y da por verificado que está al día.
  - Si hay commit nuevo (`commit-updated`), baja el raw **pineado al SHA exacto del commit** (`raw.githubusercontent.com/<owner>/<repo>/<commitSha>/<path>`), evitando la caché CDN de `refs/heads/main` que puede servir versiones viejas durante minutos.
  - **Protección anti-CDN stale**: si la API de GitHub da rate-limit/cae y el raw de `main` devuelve algo distinto del último commit ya verificado, conserva el commit verificado local (`verified-local-kept`) en vez de degradar la lista con una copia cacheada vieja. Se reintenta solo en el siguiente refresh.
- **Protección contra respuestas basura**: si la URL devuelve HTML (página de error/proxy), vacío o 0 user IDs válidos, lo rechaza como fallo de descarga y **no sobrescribe** el archivo local ni borra los IDs en memoria. Si todos los remotos fallan, mantiene la lista anterior y/o archivo local (`local-fallback`).
- **Metadata local**: se guarda en `data/blacklist-global-bot.txt.meta.json` (`BLACKLIST_META_FILE` para cambiarlo; está bajo `data/` ignorado por git). Guarda hashes, ETags y último commit SHA para auto-reparar el archivo local si alguien lo edita a mano.
- En consola/audit log el arranque muestra `Blacklist refrescada` con `status`, `hashMatch`, `commitSha` e `ids`.
