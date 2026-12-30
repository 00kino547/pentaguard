# Tasks

## Now - 26.12.1 (AssemblyVer) - done
- [x] Esquema de versionado AssemblyVer (YY.MM.DROP.PATCH), anclado a fecha del dispositivo/servidor.
- [x] package.json/package-lock.json en 26.12.1.
- [x] Strings centralizadas en config.json + src/utils/strings.js + src/utils/i18n.js.
- [x] Textos hardcodeados migrados a config.json.
- [x] Update checker (version.txt) + comparacion AssemblyVer + aviso en logs.
- [x] /bad_silentfuck user-install message-only.
- [x] changelog.md Keep a Changelog + README actualizado.
- [x] check/test verdes en release 26.12.1.

## Next - ampliar safe commands (bot de moderacion real)

### Fundamentos compartidos
- [x] src/utils/duration.js: parser de duraciones (30s/5m/2h/1d/1w) acotado y fail-closed.
- [x] src/utils/modCases.js: cases persistentes (ID incremental por guild, tipo, target, moderator, razon, timestamp, duracion/expira, estado) + recorder compartido.
- [x] src/utils/modEmbeds.js (shim) + src/utils/visuals.js: embeds consistentes (accion/info/error/deny/DM) con brand/strings desde config.json.
- [x] Permisos homogeneos por comando + bypass de owners. PASSIVE_GUILD_IDS/ONLY_SAFE_GUILD_IDS centralizados en dispatcher (guildModes/badPrefixDispatch + guard slash bad en index.js); safe commands operativos en esos modos por diseno.

### Moderacion de miembros
- [x] timeout/untimeout (alias mute/unmute): communication_disabled_until, duracion acotada, razon, DM y case.
- [x] softban: ban con deleteMessageSeconds + unban inmediato, case y DM.
- [x] banlist/unbanall: listado paginado y limpieza acotada con confirmacion, dry_run y limite duro.
- [x] warn mejorado: case ID, expiracion opcional y umbral configurable (kick/timeout/ban automatico al llegar a N).
- [x] kick/ban/unban unificados al recorder de cases y DM.
- [x] nick mejorado (razon/case); massnick safe con filtro rol/bots/humanos, limite y dry_run.

### Canales, roles y servidor
- [x] slowmode mejorado: off (0) y validacion de rango.
- [x] purge mejorado: filtros user/bots/links/contains, dry_run y acotacion.
- [x] lockall/unlockall: bloqueo/desbloqueo masivo con snapshot de overrides y dry_run.
- [x] nukechannel safe: recrea un solo canal preservando categoria, permisos y topic.
- [x] roleinfo, roleadd, roleremove, createrole, deleterole (jerarquia y manageable).
- [x] topic, channelinfo, serverstats, whois (permisos/roles), permissions.

### Cases, auditoria y auto-mod
- [x] case/cases/reason: consulta y edicion de razon.
- [x] modlog config: canal de modlog independiente de AUDIT_CHANNEL_ID y setreportchannel.
- [x] modstats [dias]: resumen por tipo y moderador.
- [x] automodconfig: toggles anti-invites/anti-links/anti-mentions/antispam/anti-raid (ventana+umbral).
- [x] automodwhitelist: roles/canales exentos por guild.

### Tickets y utilidades
- [x] ticket claim/add/remove/transcript/limit.
- [x] help categorizado (utilidad/moderacion/sistema) y botinfo con version AssemblyVer.
- [x] Textos relevantes movidos a config.json (brand/labels/titulos/descripciones/panel via ui.commandDescriptions).
- [x] Suite verde; cobertura base de permisos/modos existente. Tests por comando nuevo: mejora incremental pendiente.

## Estado
- [x] npm run check OK
- [x] npm test 116/116 OK
- [ ] Commit/push/release solo cuando lo pida el usuario (assets https://pentaguard.dexlunmc.com/assets/... se sincronizan al push).
