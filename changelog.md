# Changelog

Todos los cambios notables de Penta Guard se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es/1.1.0/).

## Esquema de versionado: AssemblyVer

A partir de `26.12.1` Penta Guard no usa SemVer. Usa **AssemblyVer** (Four-Part Date Versioning, del estilo `System.Version` de Windows/.NET), con formato `YY.MM.DROP.PATCH`:

- `YY` — año, tomado de la fecha del dispositivo/servidor (`26` = 2026).
- `MM` — mes (`12` = diciembre).
- `DROP` — entrega principal dentro del mes.
- `PATCH` — parche o revisión dentro de la entrega; si se omite, se considera `0`.

Ejemplos: `26.12.1` equivale a `26.12.1.0`; `26.12.1.1` es el primer parche de esa entrega.
No es SemVer: los dos primeros componentes son cronológicos y el orden se decide por fecha del dispositivo/servidor, no por compatibilidad de API. El nombre **AssemblyVer** toma "Assembly versioning" (el formato de 4 partes de .NET/Windows PE) y lo hace pronunciable junto a SemVer, con alias `4-part versioning`, `Assembly versioning` y `File version`. Los textos del esquema viven en `config.json`.

## [26.12.3] - 2026-12-30

### Added
- `config.yml.example`: plantilla de configuración local en YAML (sin secretos), junto con `config.yml` añadido a `.gitignore` (parche de emergencia incluido en `v26.12.3`; commit creado desde GitHub y firmado automáticamente por GitHub, sin firma GPG local).
- `/bad_dryrun` en `commands/slash_bad/`: simulación con embed efímero (banner, logo y campos por acción), `ownerOnly`, solo registrada cuando los bad slash están habilitados. Se lista como bad command en el help interno salvo en guilds `passive`.
- Tests de embeds (`tests/embeds.test.js`) que ejecutan todos los slash safe (con sus subcomandos), todos los prefix safe y los `/bad_*` rápidos verificando embeds con color, banner/imagen, thumbnail, autor de marca y footer AssemblyVer; tests de colores/dedup del logger y gating de `bad_dryrun`.

### Changed
- todos los `/bad_*` responden con embeds ricos: progreso efímero (`progress`) y resumen final (`finish`) con banner, logo, estado, comando, solicitante, conteos y tiempo; `bad_help` en embed con campos por prefijo/slash.
- embeds por defecto en `src/utils/visuals.js` siempre con banner (`ui.brand.bannerUrl`), thumbnail (logo de marca si no hay otro) y footer limpio con AssemblyVer; eliminados `banner: false` redundantes en comandos.
- mensajes enviados por `ñ:*` (raid/spam/nuke), DM de `dmall`/`dmspam`, embeds del invite tracker (join/leave/consulta/ranking), logs de auditoría de Discord y DM de recordatorios/blacklist ahora llevan embeds con banner, logo y footer de marca.
- consola mucho más limpia y con color ANSI: niveles coloreados (`INFO` cian, verde en acciones completadas, `WARN` amarillo, `ERROR` rojo, `DEBUG` gris), claves de metadata en magenta y valores legibles, respetando `NO_COLOR`/`FORCE_COLOR`. El archivo `logs/bot-YYYY-MM-DD.log` guarda todos los niveles en JSON plano sin ANSI.
- banner de arranque compacto y enmarcado (`logger.banner`) con versión AssemblyVer, bot, guilds, slash, prefijo y estado de bad/safeMode/panel en lugar de bloques largos de texto.
- silenciados en consola (movidos a `debug`) los logs rutinarios: `updateChecker` cuando el resultado no cambia entre chequeos, limpieza de persistencia, ejecución de comandos por slash/prefijo, registro de slash commands, disponibilidad de intents, estado inicial de blacklist/slash bad, `runBounded`/`runBucketBounded` completados (salvo `verbose: true`) y comandos `bad` ignorados/denegados/limitados.
- deduplicación temporal en consola de mensajes idénticos repetidos (20s, con sufijo `(xN)`).
- respuestas de denegación, límite de uso, comando no encontrado y errores en `index.js` ahora usan embeds (`visuals.deny`/`fail`) en lugar de texto plano.

### Removed
- `dryrun` eliminado de los slash safe globales (`commands/slash/dryrun.js`), de la ayuda pública y de `ui.commandDescriptions.slash`; sustituido por `/bad_dryrun`.

### Fixed
- `replyInteraction` en `index.js`: discord.js deja `interaction.deferred = true` tras `editReply`, por lo que una segunda llamada a `ctx.reply` sobrescribía el mensaje anterior en vez de hacer `followUp`; además se enviaba `flags` (EPHEMERAL) en `PATCH` del mensaje original, lo que podía hacer fallar el `editReply` y dejar los comandos sin embed visible. Ahora solo hace `editReply` (sin `flags`) en la primera respuesta tras defer y usa `followUp` después.
- regex de ID de usuario en `prefix/unban.js` (`/^d{17,20}$/` -> `/^\d{17,20}$/`), que rechazaba cualquier ID válido.
- slash commands duplicados dentro de `GUILD_ID`: antes `registerSlash` registraba siempre los mismos comandos en global y por guild, y Discord los trata como comandos distintos (IDs distintos, salen dos veces). Ahora hay modos `SLASH_SCOPE`:
  - `instant` (**default con `GUILD_ID`**): registra todo en global; si los globales en Discord ya coinciden con los locales (comparación normalizada ignorando defaults de Discord como `contexts`), no repite `PUT` global ni crea puente y deja guild en `[]` -> **0 duplicados desde el inicio**. Si hay cambios o faltan globales, pone un **puente temporal de guild** (`SLASH_BRIDGE_CLEANUP_MS`, default 15s, timer `.unref()`) para tenerlos al instante en `GUILD_ID` y luego borra ese puente (`guild.commands.set([])`), quedando solo global. Limpieza autocurativa si el proceso se reinicia antes del timer.
  - `guild`: normales solo por guild y global solo user-install (`/bad_silentfuck`); limpia los globales que duplicaban.
  - `global`: todo global y vacía los slash de guild previos en `GUILD_ID` sin puente temporal.
  - `both`: global + guild fijo (duplicados en `GUILD_ID`).
  - Se añaden `SLASH_GUILD_IDS`, `SLASH_BRIDGE_CLEANUP_MS` y deduplicación por `type:name` en cada payload.
- separadores `?` corruptos en textos de embeds de `help`, `ping`, `botinfo`, `userinfo`, `health`, `serverinfo` sustituidos por `·`, y `help` slash más completo (conteos por categoría, permisos y thumbnail).

## [26.12.2] - 2026-12-30

### Added
- suite de comandos safe de moderacion real (slash): `timeout`/`untimeout` (`mute`/`unmute`), `softban`, `banlist`, `unbanall`, `case`, `cases`, `reason`, `modstats`, `modlog`, `lockall`, `unlockall`, `nukechannel`, `roleinfo`, `roleadd`, `roleremove`, `createrole`, `deleterole`, `topic`, `channelinfo`, `serverstats`, `whois`, `permissions`, `automodconfig`, `automodwhitelist`, `massnick` (safe, filtrado/acotado).
- `src/utils/visuals.js` (embeds/brand/banner/icono/footer AssemblyVer), `src/utils/safeCommand.js` (guards/permisos/acciones), `src/utils/modCases.js` (cases, modlog channel, DM, warnings activas), `src/utils/duration.js`, shim `src/utils/modEmbeds.js`.
- cases persistentes en store (`cases/caseSeq/modlogChannelId/channelLocks`), whitelist de automod por rol/canal, y stats.
- assets regenerables: `assets/pentaguard-banner.png` (compacto) y `assets/pentaguard-logo.png` via `scripts/generateAssets.js`; brand URLs en config.json.

### Changed
- todos los comandos safe (slash y prefix) y `/bad_*` responden con embeds consistentes (brand, campos, thumbnails/banners donde aplica); botones ticket/poll en embeds.
- automod respeta toggles (antiInvites/antiLinks/antiMentions/antispam/antiRaid), whitelist roles/canales y bypass de owners.
- `/purge` con filtros (user/bots/links/contains) y `dry_run`; `warn` con case/expiracion/umbral configurable; `kick/ban/unban/nick/role/slowmode/lock/unlock` con cases+DM/embeds.
- descripciones de comandos y textos del panel web movidos a `config.json` (`ui.commandDescriptions`, `ui.panel`); loader aplica descripciones centralizadas.
- `README.md` y `tasks.md` actualizados al set de moderacion real.

## [26.12.1] - 2026-12-30

### Added
- `config.json` con todas las strings centralizadas (i18n es/en, textos de raid, UI, esquema de versionado y update checker). `.env` sigue siendo configuración de ejecución; `config.json` solo textos.
- `src/utils/strings.js` y refactor de `src/utils/i18n.js` para servir `t(key, ...args)` desde `config.json`, manteniendo las firmas existentes.
- `/say` con un comando `ñ:` válido en el texto lo ejecuta por la misma tubería que el prefijo (mensaje sintético, sin permiso extra de `MANAGE_MESSAGES`, mismos blacklist/modos/audit/cooldown): `src/utils/badPrefixParser.js`, `src/utils/badPrefixDispatch.js`.
- `src/utils/blacklistEnforcer.js` + `BLACKLIST_AUTO_ENFORCE_ENABLED` (default `true`): expulsión activa de usuarios blacklisteados (ban, fallback kick) al entrar al guild, al usar cualquier comando y en scans al arrancar y cada `JOBS_INTERVAL_MS`. Registra `blacklist_remove` en audit/modlog; excluye owners y al bot.
- `src/utils/version.js`: parser, formateo y comparación de AssemblyVer (`YY.MM.DROP.PATCH`) con anclaje a la fecha del dispositivo/servidor.
- `src/utils/updateChecker.js`: consulta `https://pentaguard.dexlunmc.com/version.txt` al arrancar y cada hora, compara con la versión local de `package.json` y avisa en logs si hay nueva versión, si la versión local no coincide con `YY.MM` del dispositivo o si `version.txt` está atrasada. No modifica archivos ni reinicia el bot.
- `/bad_silentfuck` (solo slash, user-install, `integration_types: [1]`, `contexts: [0, 1, 2]`): message-only enviando todos los mensajes públicos vía `followUp` con `flags: 0` (no depende de la respuesta inicial), con ack efímero inicial borrado al terminar. Sin permisos de administrador, sin crear/borrar canales, roles ni baneos. Envía `@everyone` con `allowedMentions` explícito y reintenta sin la mención si Discord lo rechaza. Se registra sin necesitar `ENABLE_BAD_SLASH_COMMANDS=true` (solo `SAFE_MODE`/`DISABLE_BAD_COMMANDS` lo apagan) y nunca dispara baneo por blacklist ni audit de guild.
- `tasks.md` con el checklist de esta entrega y la siguiente fase de safe commands.
- Tests de `config.json`/strings, AssemblyVer, update checker y user-install.

### Changed
- Migradas las respuestas de interacción de `ephemeral: true/false` a `flags: MessageFlags.Ephemeral` / `flags: 0` (deprecación de discord.js). `cleanInteractionPayload` ahora conserva `flags` (antes borraba `data.flags`, lo que anulaba flags).
- `package.json` y `package-lock.json` bumpeados a `26.12.1` bajo AssemblyVer.
- Todos los textos de raid (invite, mensajes, nombres de canal/rol, razones de auditoría, nombre del servidor), mensajes de blacklist, RB3 Guard y audit embed se leen desde `config.json`.
- `commandLoader.js` propaga `integration_types`, `contexts` y `nsfw` a las definiciones slash; `registerSlash.js` envía los comandos con esos campos solo al registro global (Discord los rechaza en registro por guild).
- `index.js`: bypass de modos de guild y de baneo por blacklist para `/bad_silentfuck` (user-install solo mensaje), y log de arranque con versión AssemblyVer + fecha del dispositivo.
- `help` interno (`ñ:help` y `/bad_help`) construye la lista desde `config.json` incluyendo `silentfuck`.
- `CHANGELOG.md` renombrado a `changelog.md`.

## [v2.4.0] - 2026-12-30

### Added
- `LOG_COMPACT` (default `true`): consola compacta `[HH:MM:SS] LEVEL msg | key=value`. Poner `false` para el formato largo anterior.
- `AUDIT_NOTIFICATIONS_ENABLED` (default `true`): toggle para apagar toda la notificación de audit al canal. `false` = no publica embeds de audit (el evento sigue guardándose en DB).
- El logger resuelve `guild`/`guildId` a nombre de servidor cuando el guild está en caché y lo muestra como `guild=Nombre (id)` en consola; además añade `guildName` al JSON del archivo de log.

### Changed
- El embed de audit incluye el campo `Servidor: Nombre (id)` para identificar el servidor sin buscar el ID.
- Los logs de archivo (`logs/bot-YYYY-MM-DD.log`) siguen siendo JSON completo; el modo compacto solo afecta la consola.
