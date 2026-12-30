# Changelog

## v2.4.0 (2026-12-30)

### Added
- `LOG_COMPACT` (default `true`): consola compacta `[HH:MM:SS] LEVEL msg | key=value`. Poner `false` para el formato largo anterior.
- `AUDIT_NOTIFICATIONS_ENABLED` (default `true`): toggle para apagar toda la notificación de audit al canal. `false` = no publica embeds de audit (el evento sigue guardándose en DB).
- El logger resuelve `guild`/`guildId` a nombre de servidor cuando el guild está en caché y lo muestra como `guild=Nombre (id)` en consola; además añade `guildName` al JSON del archivo de log.

### Changed
- El embed de audit incluye el campo `Servidor: Nombre (id)` para identificar el servidor sin buscar el ID.
- Los logs de archivo (`logs/bot-YYYY-MM-DD.log`) siguen siendo JSON completo; el modo compacto solo afecta la consola.
