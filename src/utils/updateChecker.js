const strings = require("./strings");
const { parseAssemblyVersion, readPackageVersion, evaluateVersions } = require("./version");

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_REFRESH_MS = 3600000;

let lastFailureKey = null;
let lastSuccessKey = null;

function describeError(error) {
  if (!error) return "error desconocido";
  const base = error.message ? String(error.message) : String(error);
  const cause = error.cause;
  if (!cause) return base;
  const detail = cause.code || cause.message || String(cause);
  return `${base} (${detail})`;
}

async function fetchRemoteText({ url, timeoutMs, fetchImpl }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const doFetch = fetchImpl || global.fetch;
  try {
    const res = await doFetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "user-agent": "PentaGuard-UpdateChecker/26.12 (+https://github.com/00kino547/pentaguard)",
        accept: "text/plain, */*;q=0.8",
        "cache-control": "no-cache",
      },
    });
    const status = Number(res.status || (res.ok ? 200 : 0));
    const headers = res.headers || {};
    const getHeader = (name) => {
      if (typeof headers.get === "function") return headers.get(name);
      return headers[name] || headers[name.toLowerCase()] || null;
    };
    const contentType = getHeader("content-type");
    if (!res.ok || status < 200 || status >= 300) {
      throw new Error(`HTTP ${status}`);
    }
    const body = String(await res.text());
    if (contentType && /text\/html/i.test(contentType)) {
      throw new Error("version.txt devolvio HTML");
    }
    if (/^\s*<!doctype html|<html/i.test(body.slice(0, 1024))) {
      throw new Error("version.txt devolvio HTML");
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

async function checkForUpdates(options = {}) {
  const cfg = strings.updateChecker || {};
  const url = options.url || cfg.url || "https://pentaguard.dexlunmc.com/version.txt";
  const timeoutMs = options.timeoutMs || cfg.timeoutMs || DEFAULT_TIMEOUT_MS;
  const date = options.date || new Date();
  const logger = options.logger || null;
  const log = (level, message, meta) => {
    if (logger && typeof logger[level] === "function") logger[level](message, meta);
  };

  try {
    const current = options.current || readPackageVersion();
    const body = await fetchRemoteText({
      url,
      timeoutMs,
      fetchImpl: options.fetchImpl,
    });
    const remote = parseAssemblyVersion(body);
    if (!remote) {
      const error = "version.txt no contiene una version AssemblyVer valida";
      log("warn", "[updateChecker] " + error, { url, body: body.slice(0, 120) });
      return { ok: false, error, url };
    }

    lastFailureKey = null;
    const evaluation = evaluateVersions({ current, remote, date });
    const result = { ok: true, url, ...evaluation };

    const successKey = [
      result.status,
      result.current,
      result.remote,
      result.updateAvailable,
      result.currentDateMatch,
      result.remoteStale,
    ].join("|");
    const repeatSuccess = successKey === lastSuccessKey;
    lastSuccessKey = successKey;

    if (result.updateAvailable) {
      log(repeatSuccess ? "debug" : "warn", `[updateChecker] nueva version disponible: ${result.current} -> ${result.remote}`, {
        scheme: strings.versionScheme.shortName,
        deviceDate: result.deviceDate,
        url,
      });
    } else {
      log(repeatSuccess ? "debug" : "info", `[updateChecker] version actual: ${result.current} (remota ${result.remote})`, {
        scheme: strings.versionScheme.shortName,
        status: result.status,
        deviceDate: result.deviceDate,
      });
    }

    if (!result.currentDateMatch && !repeatSuccess) {
      log("warn", "[updateChecker] la version local no coincide con YY.MM del dispositivo", {
        current: result.current,
        deviceDate: result.deviceDate,
      });
    }
    if (result.remoteStale && !repeatSuccess) {
      log("warn", "[updateChecker] version.txt atrasada respecto a la fecha del dispositivo", {
        remote: result.remote,
        deviceDate: result.deviceDate,
      });
    }

    return result;
  } catch (error) {
    const message = describeError(error);
    const key = `${url}:${message}`;
    const repeat = key === lastFailureKey;
    lastFailureKey = key;
    log(repeat ? "debug" : "warn", "[updateChecker] no se pudo comprobar la version", { url, error: message });
    return { ok: false, error: message, url, repeated: repeat };
  }
}

function startUpdateChecker({ logger, ...options } = {}) {
  const refreshMs = options.refreshMs === undefined
    ? (strings.updateChecker && strings.updateChecker.refreshMs) || DEFAULT_REFRESH_MS
    : options.refreshMs;

  const run = () => checkForUpdates({ logger, ...options });
  const first = run();
  if (refreshMs > 0) {
    const timer = setInterval(() => {
      run().catch(() => null);
    }, refreshMs);
    timer.unref?.();
    return { first, timer };
  }
  return { first, timer: null };
}

module.exports = { checkForUpdates, startUpdateChecker, fetchRemoteText };
