# Tasks

## Now — 26.12.1 (AssemblyVer) — done
- [x] Esquema de versionado con nombre memorable y coherente: **AssemblyVer** (`YY.MM.DROP.PATCH`, Four-Part Date Versioning, estilo Windows/.NET `System.Version`), distinto de SemVer y anclado a la fecha del dispositivo/servidor.
- [x] `package.json` y `package-lock.json` bumpeados a `26.12.1` (`26.12.1.0` al omitir PATCH).
- [x] Centralizar strings en `config.json` (i18n es/en, raid, UI, esquema, update checker) y cargar vía `src/utils/strings.js` + `src/utils/i18n.js`.
- [x] Migrar textos hardcodeados de `commands/`, `src/utils/blacklist.js`, `src/utils/rb3Guard.js` e `index.js` a `config.json`.
- [x] Update checker: `src/utils/updateChecker.js` + `src/utils/version.js` consultan `https://pentaguard.dexlunmc.com/version.txt`, comparan AssemblyVer con la versión local y la fecha del dispositivo/servidor, avisan en logs al arrancar y cada hora.
- [x] `silent_fuck`: `/bad_silentfuck` (solo slash, user-install, `integration_types: [1]`, `contexts: [0, 1, 2]`, message-only vía `reply`/`followUp`, sin permisos admin ni acciones de guild). Loader propaga campos user-install; registro global/guild separado.
- [x] `changelog.md` en formato Keep a Changelog con explicación de AssemblyVer y entrada `26.12.1`; README actualizado.
- [x] `npm run check` (140 JS) y `npm test` (102/102).

## Next — ampliar safe commands (bot de moderación real)

### Fundamentos compartidos
- [ ] `src/utils/duration.js`: parser de duraciones (`30s`, `5m`, `2h`, `1d`, `1w`) acotado y fail-closed.
- [ ] `src/utils/modCases.js`: cases persistentes en `store` con ID incremental por guild, tipo, target, moderator, razón, timestamp, duración y estado; shared recorder para todo comando de moderación.
- [ ] `src/utils/modEmbeds.js`: embeds consistentes (aviso al usuario, log de modlog, summary efímero) con strings desde `config.json`.
- [ ] Permisos homogéneos por comando + bypass de owners + respeto de `PASSIVE_GUILD_IDS`/`ONLY_SAFE_GUILD_IDS`.

### Moderación de miembros
- [ ] `timeout` / `untimeout` (y alias `mute`/`unmute`): `communication_disabled_until`, duración acotada, razón, DM al afectado y case.
- [ ] `softban`: ban con `delete_message_days` y unban inmediato, case y DM.
- [ ] `banlist` / `unbanall`: listado paginado de bans y limpieza acotada con confirmación, `--dry-run` y límite duro.
- [ ] `warn` mejorado: case ID, warnings con expiración opcional y umbral configurable (kick/timeout automático al llegar a N).
- [ ] `kick` / `ban` / `unban` unificados al recorder de cases y DM opcional.
- [ ] `nick` mejorado: razón y case; `massnick` safe con filtro de roles y límite.

### Canales, roles y servidor
- [ ] `slowmode` mejorado: `off`, duración parseada y validación de rango.
- [ ] `purge` mejorado: filtros `user`, `bots`, `links`, `embeds`, `mentions`, `before`/`after`, `--dry-run` y acotación.
- [ ] `lockall` / `unlockall`: bloqueo/desbloqueo masivo de canales con snapshot de overrides y `--dry-run`.
- [ ] `nukechannel` safe: recrea un solo canal preservando categoría, permisos y topic (sin tocar el resto del guild).
- [ ] `roleinfo`, `roleadd`, `roleremove`, `createrole`, `deleterole` (safe, jerarquía y `manageable`).
- [ ] `topic`, `channelinfo`, `serverstats`, `whois` (permisos efectivos y roles), `permissions`.

### Cases, auditoría y auto-mod
- [ ] `case <id>` / `cases [usuario]` / `reason <id> <texto>`: consulta y edición de razón de casos.
- [ ] `modlog` config: canal de modlog independiente de `AUDIT_CHANNEL_ID` y `setreportchannel`.
- [ ] `modstats [dias]`: resumen de acciones por tipo y moderador.
- [ ] `automodconfig`: toggles de antispam, anti-invites, anti-mentions, anti-links y anti-raid (ventana + umbral).
- [ ] `automodwhitelist`: roles/canales exentos por guild.

### Tickets y utilidades
- [ ] `ticket claim/add/remove/transcript` y `ticket limit` por usuario.
- [ ] `help` categorizado (utilidad / moderación / sistema) y `botinfo` con versión AssemblyVer del esquema.
- [ ] Mover textos restantes (descripciones de comandos, embeds, panel web) a `config.json`.
- [ ] Tests por comando nuevo: permisos, DM, cooldown, cases y modos de guild.
