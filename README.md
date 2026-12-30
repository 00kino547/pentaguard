# Penta Guard Bot

Bot de Discord basado en `discord.js` v14. Versión `26.12.3` (**AssemblyVer**, `YY.MM.DROP.PATCH`).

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
- Soporte `.env` (dotenv) para ejecución y `config.json` para strings
- i18n básico (`es` / `en`) desde `config.json`
- Update checker contra `version.txt` con esquema AssemblyVer
- `/bad_silentfuck` como integración de usuario (user-install, message-only)
- Docker, PM2 y CI listos

## Requisitos
- Node.js 18+
- Token de bot de Discord
- Para slash commands: invita la app con el scope `applications.commands`

## Configuración
`.env` es la fuente de configuración de ejecución (token, prefijos, IDs, modos, intents). Pon tu token y ajusta lo que necesites. `.env.example` es solo la plantilla.

`config.json` contiene **solo strings y metadatos de texto**: i18n (`es`/`en`), mensajes de raid, nombres de canal/rol, razones de audit, textos de UI, esquema de versionado y URL del update checker. Cambia textos ahí sin tocar código.

### Versionado AssemblyVer
`26.12.3` sigue **AssemblyVer** (Four-Part Date Versioning, estilo `System.Version` de Windows/.NET), no SemVer: `YY.MM.DROP.PATCH` anclado a la fecha del dispositivo/servidor (`26` = 2026, `12` = diciembre, `1` = entrega, `PATCH` = 0 si se omite). Detalles en `changelog.md` y `config.json → versionScheme`.

### Update checker
Al arrancar (y cada hora) se consulta `https://pentaguard.dexlunmc.com/version.txt`, se compara con la versión de `package.json` usando AssemblyVer y la fecha local, y se avisa en logs si hay versión nueva. No descarga código ni reinicia el bot. URL y tiempos se ajustan en `config.json → updateChecker`.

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

Discord guarda los comandos **globales** y los **de guild** como registros distintos (IDs distintos). Si registras el mismo comando en los dos ámbitos, dentro de `GUILD_ID` aparece **duplicado** aunque esté bien puesto. Por eso ya no se registra en ambos por defecto; se elige con `SLASH_SCOPE`:

- `SLASH_SCOPE=instant` (**por defecto cuando `GUILD_ID` está puesto**, alias `hybrid`/`bridge`): pensado para tener **global** y **al instante en `GUILD_ID`** con el mínimo duplicado posible:
  - En un arranque normal donde los comandos globales en Discord **ya coinciden** con los locales (comparando nombre, descripción, `integration_types` y `options` normalizados): **no toca global** (sin `PUT` global innecesario) y deja los slash de guild en `[]` (limpia restos de registros antiguos). Resultado: **solo global, cero duplicados desde el segundo 0**.
  - Si los comandos **cambian, faltan o sobran** respecto a los globales: registra global y crea un **puente temporal por guild** en `GUILD_ID` para tenerlos al instante; pasados `SLASH_BRIDGE_CLEANUP_MS` ms (default **15000**, con `.unref()`) **borra automáticamente ese puente (`guild.commands.set([])`)** y quedan solo los globales. Durante esos segundos iniciales tras un cambio puede haber solape momentáneo; después queda limpio. El puente es autocurativo entre reinicios (si reinicias antes de limpiar, el siguiente arranque lo limpia al detectar global ya sincronizado).
  - Pon `SLASH_BRIDGE_CLEANUP_MS=0` si no quieres puente temporal en ningún caso (equivale a `global`).
- `SLASH_SCOPE=guild`: los comandos normales van **solo por guild** en `GUILD_ID` (instantáneo siempre, sin bridge) y global solo conserva user-install (`/bad_silentfuck`). En otros servidores fuera de `GUILD_ID` no estarán los slash normales.
- `SLASH_SCOPE=global` (por defecto cuando `GUILD_ID` está vacío): solo global y limpia los slash de guild de `GUILD_ID` sin puente temporal. Propagación global: normalmente segundos/minutos; `Ctrl+R` en Discord refresca la caché del cliente.
- `SLASH_SCOPE=both`: registra en ambos ámbitos de forma fija (duplicados permanentes dentro de `GUILD_ID`).
- `SLASH_GUILD_IDS` (opcional): varios IDs separados por coma o espacio para los modos `instant`/`guild`/`both`/`global`. Por defecto usa `GUILD_ID`.
- Dentro de un mismo ámbito los nombres duplicados se deduplican automáticamente antes de llamar a Discord (`type` + `name`).
- Si falla un ámbito, el otro sigue (si solo falla la limpieza de guild en modo `global`, se avisa con `warn` pero los globales ya quedan registrados).

Para activar comandos destructivos como slash:

```env
ENABLE_BAD_SLASH_COMMANDS=true
```

Si `SAFE_MODE=true` o `DISABLE_BAD_COMMANDS=true`, ningún `/bad_*` se registra (incluido `/bad_silentfuck`).

`/bad_silentfuck` se registra siempre que la app tenga **User Installation** activa, aunque `ENABLE_BAD_SLASH_COMMANDS=false`: es user-install message-only y no requiere permisos de guild. El resto de `/bad_*` sí necesita `ENABLE_BAD_SLASH_COMMANDS=true`.

### `/say` con comandos internos
Si el texto de `/say` contiene un comando `ñ:` válido (por ejemplo `/say ñ:fuck` o `hola ñ:nuke`), se ejecuta por la misma tubería que si lo hubieras escrito normalmente: mensaje sintético, sin el permiso extra `MANAGE_MESSAGES` de `/say`, sin respuesta visible del slash, con la misma blacklist, modos de guild, `SAFE_MODE`, audit y cooldown. El texto anterior al comando no se publica; los argumentos van después del nombre del comando. Sin un `ñ:` + comando válido, `/say` repite el texto como siempre.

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
- Utilidad: `help`, `ping`, `uptime`, `botinfo`, `serverinfo`/`serverstats`, `userinfo`/`whois`, `avatar`, `membercount`, `invites`, `invitetracker`, `health`, `queue`, `invite`, `channelinfo`, `permissions`
- Moderacion: `say`, `purge`, `kick`, `ban`, `unban`, `softban`, `timeout`/`mute`, `untimeout`/`unmute`, `slowmode`, `lock`, `unlock`, `lockall`, `unlockall`, `nukechannel`, `role`, `roleinfo`, `roleadd`, `roleremove`, `createrole`, `deleterole`, `nick`, `massnick`, `warn`, `warnings`, `clearwarnings`, `temprole`, `topic`, `banlist`, `unbanall`
- Casos/auditoria: `case`, `cases`, `reason`, `modstats`, `modlog`
- Sistema: `backup`, `restore`, `ticket` (open/claim/add/remove/transcript/limit), `report`, `poll`, `remind`, `automod`, `automodconfig`, `automodwhitelist`, `automodkeyword`, `automodlist`, `setreportchannel`

Los comandos safe responden con embeds profesionales (brand/banner/icono configurables en `config.json` -> `ui.brand`). Los `/bad_*` tambien usan embeds.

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

## Comandos destructivos

Con `ENABLE_BAD_SLASH_COMMANDS=true`:

```text
/bad_help /bad_start /bad_nuke /bad_spam /bad_bypass /bad_fuck /bad_silentfuck
/bad_admin /bad_createrol /bad_deleterol /bad_server /bad_dmall /bad_dmspam /bad_massnick /bad_dryrun /bad_off
```

Con prefijo:

```text
ñ:help ñ:start ñ:nuke ñ:spam ñ:bypass ñ:fuck
ñ:admin ñ:createrol ñ:deleterol ñ:server ñ:dmall ñ:dmspam ñ:massnick ñ:off
```

- `/bad_*`: progreso efímero (solo lo ve quien ejecuta) y embed final de resultado con banner, logo, campos de conteo, estado, comando y solicitante. `/bad_help` y `/bad_dryrun` responden siempre en embed efímero; `/bad_silentfuck` envía mensajes públicos.
- `dryrun` es `/bad_dryrun`: no se registra globalmente como slash safe cuando los bad slash están deshabilitados (`ENABLE_BAD_SLASH_COMMANDS=false`). Sale listado como bad command en el help interno (`/bad_help` y `ñ:help`), excepto en guilds `passive`, donde no se lista ni se ejecuta.
- `ñ:*`: silenciosos en chat; borran el mensaje de invocación y escriben solo en logs (sus mensajes de raid llevan embed con banner/logo). `ñ:help` envía por DM embed + texto y confirma con embed efímero.

### `/bad_silentfuck` (integración de usuario, message-only)
- Declarado con `integration_types: [1]` (USER_INSTALL) y `contexts: [0, 1, 2]` (guild, bot DM, canal privado); se registra solo a nivel global.
- Requiere activar **User Installation** en el Developer Portal de la app e instalarla en el usuario; no necesita permisos de administrador ni invitación al servidor.
- Envía todos los mensajes públicos por `followUp` con `flags: 0` (no usa `ephemeral`, deprecado) y borra al final el ack efímero inicial. Así no depende de la respuesta inicial, que Discord puede forzar a efímera u ocultar.
- `veces`: 1-5, default 5. Discord limita a **5 follow-ups por interacción** cuando la app es solo user-install y no está instalada en el servidor.
- Menciona `@everyone` con `allowedMentions: { parse: ["everyone"] }`, pero Discord exige que el usuario tenga permiso **Mencionar a todos** en el canal y respeta AutoMod/filtros del servidor; si Discord rechaza la mención, reintenta sin `@everyone`.
- No está sujeto a `PASSIVE_GUILD_IDS`/`ONLY_SAFE_GUILD_IDS` ni dispara baneo por blacklist: es una acción de usuario, no del bot en el guild.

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
- Del bloque interno, solo funciona `ñ:help` (respuesta privada por DM con embed, sin listar `/bad_dryrun`).
- Resto de `ñ:*` y `/bad_*` (incluido `/bad_dryrun`): ignorados en silencio; el detalle queda en `debug` y en el archivo JSON de logs.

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

## Consola y logs
- Consola compacta con colores ANSI (verde para acciones completadas, cian para info, amarillo para avisos, rojo para errores), banner de arranque enmarcado y deduplicación de mensajes repetidos en 20s (`(xN)`). Respeta `NO_COLOR` y `FORCE_COLOR`.
- Con `LOG_LEVEL=info` solo salen en consola eventos relevantes; los logs rutinarios (`debug`) van solo al archivo, que conserva todo en JSON puro sin códigos ANSI en `logs/bot-YYYY-MM-DD.log`.
- Para ver el diagnóstico detallado en consola: `LOG_LEVEL=debug`.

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
- `BLACKLIST_BAN_ENABLED=true`: además intenta banearlo en el guild al usar comandos.
- `BLACKLIST_AUTO_ENFORCE_ENABLED=true` (default): **expulsión activa** de cualquier ID de la blacklist. Al entrar al servidor (`GuildMemberAdd`), al usar cualquier comando (`!`, `/`, `ñ:`) y en un scan al arrancar y cada `JOBS_INTERVAL_MS` (detecta IDs recién agregados a la lista que ya estaban en el guild). Intenta `ban` primero; si faltan permisos de ban, recurre a `kick`. Nunca expulsa owners ni al propio bot. Requiere **Banear miembros** o **Expulsar miembros** y jerarquía superior al objetivo. Los scans sin baneos no imprimen líneas en consola.
- En comandos `ñ:*` o `/bad_*`: intenta expulsarlo directamente aunque `BLACKLIST_BAN_ENABLED=false`.
- `/bad_silentfuck` (user-install message-only) es la excepción: bloquea al usuario pero no toca el guild.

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

