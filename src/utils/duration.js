const { formatDuration } = require("./common");

const UNIT_MS = Object.freeze({
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
});

const DEFAULT_MAX_MS = 28 * UNIT_MS.d;

function parseDuration(raw, { minMs = 1000, maxMs = DEFAULT_MAX_MS } = {}) {
  const input = String(raw == null ? "" : raw).trim().toLowerCase();
  const match = input.match(/^(\d{1,6})\s*([smhdw])$/);
  if (!match) return { ok: false, error: "Duracion invalida. Usa 30s, 5m, 2h, 1d o 1w." };

  const value = Number(match[1]);
  const unit = match[2];
  if (!Number.isSafeInteger(value) || value <= 0) {
    return { ok: false, error: "Duracion invalida." };
  }

  const ms = value * UNIT_MS[unit];
  if (ms < minMs) return { ok: false, error: `Duracion minima: ${formatDuration(minMs)}.` };
  if (ms > maxMs) return { ok: false, error: `Duracion maxima: ${formatDuration(maxMs)}.` };
  return { ok: true, ms, text: formatDuration(ms) };
}

function formatDurationMs(ms) {
  return formatDuration(Math.max(0, Number(ms) || 0));
}

module.exports = { UNIT_MS, DEFAULT_MAX_MS, parseDuration, formatDurationMs };
