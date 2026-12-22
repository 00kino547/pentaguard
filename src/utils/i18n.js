const config = require("./config");

const STRINGS = {
  es: {
    ownerOnly: "Solo owners.",
    guildOnly: "Solo en servidores.",
    needPerms: (perms) => `Te faltan permisos: ${perms.join(", ")}`,
    invalidAmount: "Cantidad invalida.",
    notFound: "No encontre eso.",
    done: "Hecho.",
    error: "Ocurrio un error.",
    backupDone: (id) => `Backup creado: \`${id}\`.`,
    restoreDone: (id) => `Restore completado desde \`${id}\`.`,
    noBackup: "No hay backups guardados.",
    ticketCreated: (id) => `Ticket creado: <#${id}>.`,
    ticketClosed: "Ticket cerrado.",
    reportSent: "Reporte enviado.",
    pollCreated: (id) => `Encuesta creada: ${id}.`,
    reminderSet: (when) => `Recordatorio programado: ${when}.`,
    tempRoleSet: (when) => `Rol temporal programado hasta ${when}.`,
    auditTitle: "Auditoria reciente",
    queueTitle: "Cola de tareas",
    dryRunTitle: "Simulacion (dry-run)",
    autoModEnabled: "Auto-mod activado.",
    autoModDisabled: "Auto-mod desactivado.",
    keywordAdded: (word) => `Palabra bloqueada agregada: \`${word}\`.`,
    keywordRemoved: (word) => `Palabra bloqueada eliminada: \`${word}\`.`,
  },
  en: {
    ownerOnly: "Owners only.",
    guildOnly: "Guild only.",
    needPerms: (perms) => `Missing permissions: ${perms.join(", ")}`,
    invalidAmount: "Invalid amount.",
    notFound: "Not found.",
    done: "Done.",
    error: "An error occurred.",
    backupDone: (id) => `Backup created: \`${id}\`.`,
    restoreDone: (id) => `Restore completed from \`${id}\`.`,
    noBackup: "No backups saved.",
    ticketCreated: (id) => `Ticket created: <#${id}>.`,
    ticketClosed: "Ticket closed.",
    reportSent: "Report sent.",
    pollCreated: (id) => `Poll created: ${id}.`,
    reminderSet: (when) => `Reminder set: ${when}.`,
    tempRoleSet: (when) => `Temporary role set until ${when}.`,
    auditTitle: "Recent audit",
    queueTitle: "Task queue",
    dryRunTitle: "Dry-run",
    autoModEnabled: "Auto-mod enabled.",
    autoModDisabled: "Auto-mod disabled.",
    keywordAdded: (word) => `Blocked keyword added: \`${word}\`.`,
    keywordRemoved: (word) => `Blocked keyword removed: \`${word}\`.`,
  },
};

function t(key, ...args) {
  const lang = String(config.language || "es").toLowerCase().startsWith("en") ? "en" : "es";
  const table = STRINGS[lang] || STRINGS.es;
  const value = table[key] || STRINGS.es[key] || key;
  return typeof value === "function" ? value(...args) : value;
}

module.exports = { t, STRINGS };
