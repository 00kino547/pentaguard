function extractBadCommand(text, prefixBad, names) {
  const source = String(text == null ? "" : text);
  const prefix = String(prefixBad || "");
  if (!prefix) return null;

  const index = source.indexOf(prefix);
  if (index < 0) return null;

  const tail = source.slice(index + prefix.length).trim();
  const match = tail.match(/^([a-z_]+)(?:\s+([\s\S]*))?$/i);
  if (!match) return null;

  const name = match[1].toLowerCase();
  const available = names instanceof Set
    ? names
    : new Set(Array.from(names || [], (n) => String(n).toLowerCase()));
  if (!available.has(name)) return null;

  const args = String(match[2] || "").trim().split(/\s+/).filter(Boolean);
  return {
    name,
    raw: `${prefix}${tail.trim()}`,
    args,
  };
}

module.exports = { extractBadCommand };
