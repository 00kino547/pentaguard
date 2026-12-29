const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { safeRun } = require("./apiSafe");

const USER_ID_RE = /\b\d{17,20}\b/g;
const SHA40_RE = /^[0-9a-f]{40}$/i;
const DEFAULT_PRIMARY = "https://pentaguard.dexlunmc.com/blacklist-global-bot.txt";
const DEFAULT_FALLBACK = "https://github.com/00kino547/pentaguard/raw/refs/heads/main/blacklist-global-bot.txt";
const SUPPORT_DEFAULT = "el soporte del bot";

function normalizeText(text) {
  return String(text || "").replace(/\r\n?/g, "\n");
}

function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text), "utf8").digest("hex");
}

function parseBlacklist(text) {
  const ids = new Set();
  for (const match of String(text || "").matchAll(USER_ID_RE)) {
    ids.add(match[0]);
  }
  return ids;
}

function computeHashes(text, ids = null) {
  const normalized = normalizeText(text);
  const parsed = ids || parseBlacklist(normalized);
  const sortedIds = Array.from(parsed).sort().join("\n");
  return {
    contentHash: sha256Hex(normalized),
    idsHash: sha256Hex(sortedIds),
    ids: parsed,
  };
}

function readLocalInfo(filePath, logger = console) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const text = fs.readFileSync(filePath, "utf8");
    const hashes = computeHashes(text);
    return { ...hashes, text };
  } catch (error) {
    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] no se pudo leer archivo local", { filePath, error: error.message });
    }
    return null;
  }
}

function writeFileAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, content, "utf8");
  fs.renameSync(tmp, filePath);
}

function writeLocal(filePath, text, logger = console) {
  try {
    writeFileAtomic(filePath, String(text || ""));
    return true;
  } catch (error) {
    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] no se pudo escribir archivo local", { filePath, error: error.message });
    }
    return false;
  }
}

function looksLikeHtml(text, contentType) {
  if (contentType && /text\/html/i.test(String(contentType))) return true;
  const head = String(text || "").slice(0, 1024).trim().toLowerCase();
  return head.startsWith("<!doctype html") || head.startsWith("<html");
}

function parseGitHubUrl(url) {
  let u;
  try {
    u = new URL(String(url));
  } catch (_) {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch (_) { return p; }
  });

  if (host === "raw.githubusercontent.com" && parts.length >= 3) {
    return { owner: parts[0], repo: parts[1], ref: parts[2], path: parts.slice(3).join("/") };
  }
  if (host === "github.com" && parts.length >= 5) {
    const mode = parts[2].toLowerCase();
    if (mode !== "raw" && mode !== "blob") return null;
    // raw/refs/heads/main/file.txt
    if (parts[3] === "refs" && parts.length >= 7 && (parts[4] === "heads" || parts[4] === "tags")) {
      return { owner: parts[0], repo: parts[1], ref: parts[5], path: parts.slice(6).join("/") };
    }
    return { owner: parts[0], repo: parts[1], ref: parts[3], path: parts.slice(4).join("/") };
  }
  return null;
}

function githubRawByCommitUrl(gh, commitSha) {
  const encodedPath = gh.path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${gh.owner}/${gh.repo}/${commitSha}/${encodedPath}`;
}

async function httpRequest(url, timeoutMs, extraHeaders = {}, fetchImpl = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const doFetch = fetchImpl || global.fetch;
  try {
    const res = await doFetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "user-agent": "PentaGuard-Blacklist/2.3 (+https://github.com/00kino547/pentaguard)",
        accept: "text/plain, */*;q=0.8",
        ...extraHeaders,
      },
    });
    const status = Number(res.status || (res.ok ? 200 : 0));
    const headers = res.headers || {};
    const getHeader = (name) => {
      if (typeof headers.get === "function") return headers.get(name);
      return headers[name] || headers[name.toLowerCase()] || null;
    };
    if (status === 304) {
      return {
        status: 304,
        notModified: true,
        etag: getHeader("etag"),
        lastModified: getHeader("last-modified"),
        body: null,
      };
    }
    if (!res.ok || status < 200 || status >= 300) {
      const err = new Error(`HTTP ${status}`);
      err.status = status;
      throw err;
    }
    const body = await res.text();
    return {
      status: status || 200,
      notModified: false,
      etag: getHeader("etag"),
      lastModified: getHeader("last-modified"),
      contentType: getHeader("content-type"),
      body,
    };
  } finally {
    clearTimeout(timer);
  }
}

function createBlacklistManager(options = {}) {
  const config = options.config || {};
  const logger = options.logger || console;
  const settings = config.blacklist || {};
  const filePath = path.resolve(process.cwd(), settings.file || "data/blacklist-global-bot.txt");
  const metaFilePath = path.resolve(
    process.cwd(),
    settings.metaFile || `${settings.file || "data/blacklist-global-bot.txt"}.meta.json`
  );
  const primaryUrl = settings.url || DEFAULT_PRIMARY;
  const fallbackUrl = settings.fallbackUrl || DEFAULT_FALLBACK;
  const timeoutMs = Math.max(1000, Number(settings.timeoutMs) || 8000);
  const refreshMs = Math.max(60_000, Number(settings.refreshMs) || 10 * 60 * 1000);
  const supportContact = settings.supportContact || SUPPORT_DEFAULT;
  const commitCheck = settings.commitCheck !== undefined ? Boolean(settings.commitCheck) : true;
  const fetchImpl = options.fetchImpl || null;

  const initialLocal = readLocalInfo(filePath, logger);
  let ids = initialLocal ? initialLocal.ids : new Set();
  let timer = null;
  let refreshing = null;
  let meta = loadMeta();

  function loadMeta() {
    try {
      if (!fs.existsSync(metaFilePath)) return { version: 1, sources: {}, activeSource: null };
      const parsed = JSON.parse(fs.readFileSync(metaFilePath, "utf8"));
      if (!parsed || typeof parsed !== "object") return { version: 1, sources: {}, activeSource: null };
      return {
        version: 1,
        sources: parsed.sources && typeof parsed.sources === "object" ? parsed.sources : {},
        activeSource: parsed.activeSource || null,
      };
    } catch (_) {
      return { version: 1, sources: {}, activeSource: null };
    }
  }

  function saveMeta() {
    try {
      writeFileAtomic(metaFilePath, JSON.stringify(meta, null, 2));
    } catch (error) {
      if (logger && typeof logger.warn === "function") {
        logger.warn("[blacklist] no se pudo guardar metadata de hashes", { error: error.message });
      }
    }
  }

  function getSourceMeta(url) {
    return meta.sources[url] && typeof meta.sources[url] === "object" ? meta.sources[url] : {};
  }

  function updateSourceMeta(url, patch) {
    meta.sources[url] = { ...getSourceMeta(url), ...patch };
    meta.activeSource = url;
    saveMeta();
  }

  function isBlacklisted(userId) {
    const id = String(userId || "").trim();
    if (!/^\d{17,20}$/.test(id)) return false;
    return ids.has(id);
  }

  function message() {
    return `Estás en la blacklist del bot y no puedes usar comandos. Si crees que es un error, contacta con ${supportContact}.`;
  }

  function localMatchesMeta(localInfo, srcMeta) {
    if (!localInfo || localInfo.ids.size === 0) return false;
    if (!srcMeta.localContentHash || !srcMeta.idsHash) return false;
    return localInfo.contentHash === srcMeta.localContentHash && localInfo.idsHash === srcMeta.idsHash;
  }

  async function fetchGithubCommitSha(gh, url) {
    const srcMeta = getSourceMeta(url);
    // Ref ya es un commit SHA inmutable: no hace falta consultar API.
    if (SHA40_RE.test(gh.ref)) return { commitSha: gh.ref.toLowerCase(), viaApi: false };

    const apiUrl =
      `https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/commits` +
      `?path=${encodeURIComponent(gh.path)}&sha=${encodeURIComponent(gh.ref)}&per_page=1`;

    const headers = {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
    };
    const canUseEtag = Boolean(srcMeta.commitEtag && srcMeta.commitSha);
    if (canUseEtag) headers["if-none-match"] = srcMeta.commitEtag;

    try {
      const res = await httpRequest(apiUrl, timeoutMs, headers, fetchImpl);
      if (res.notModified) {
        if (srcMeta.commitSha) {
          return { commitSha: srcMeta.commitSha, viaApi: true, commitEtag: srcMeta.commitEtag || null };
        }
        return { commitSha: null, viaApi: true };
      }
      const data = JSON.parse(res.body);
      const sha = Array.isArray(data) && data[0] && SHA40_RE.test(String(data[0].sha || ""))
        ? String(data[0].sha).toLowerCase()
        : null;
      if (!sha) throw new Error("respuesta de commits GitHub sin sha válido");
      return { commitSha: sha, viaApi: true, commitEtag: res.etag || null };
    } catch (error) {
      if (logger && typeof logger.debug === "function") {
        logger.debug("[blacklist] commits API no disponible, uso raw+hash", {
          error: error.message,
        });
      }
      return { commitSha: null, viaApi: false, error: error.message };
    }
  }

  async function fetchRemoteFromUrl(url) {
    const srcMeta = getSourceMeta(url);
    const localInfo = readLocalInfo(filePath, logger);
    const gh = commitCheck ? parseGitHubUrl(url) : null;

    // 1) Para GitHub: consulta commit más reciente del archivo y compara SHA/hash antes de bajar raw.
    let commitSha = null;
    let commitApiUnavailable = false;
    let commitEtag = srcMeta.commitEtag || null;
    if (gh) {
      const commitInfo = await fetchGithubCommitSha(gh, url);
      commitSha = commitInfo.commitSha || null;
      commitApiUnavailable = Boolean(commitInfo.error);
      if (commitInfo.commitEtag !== undefined && commitInfo.commitEtag !== null) {
        commitEtag = commitInfo.commitEtag;
      }

      if (commitSha && srcMeta.commitSha === commitSha && localMatchesMeta(localInfo, srcMeta)) {
        ids = localInfo.ids;
        updateSourceMeta(url, { commitSha, commitEtag });
        if (logger && typeof logger.debug === "function") {
          logger.debug("[blacklist] sin cambios (commit+hash)", {
            source: url,
            commitSha,
            count: ids.size,
          });
        }
        return {
          ok: true,
          source: url,
          status: "commit-match",
          unchanged: true,
          hashMatch: true,
          commitSha,
          count: ids.size,
        };
      }
    }

    // 2) Fetch raw: condicional con ETag/Last-Modified SOLO si el archivo local sigue íntegro.
    const localIntact = localMatchesMeta(localInfo, srcMeta);
    const rawHeaders = {};
    if (localIntact && srcMeta.etag) rawHeaders["if-none-match"] = srcMeta.etag;
    if (localIntact && srcMeta.lastModified) rawHeaders["if-modified-since"] = srcMeta.lastModified;

    // Si conocemos el commit SHA exacto, bajamos por SHA inmutable para esquivar cache CDN de "main".
    const urlsToTry = [];
    if (gh && commitSha && !SHA40_RE.test(gh.ref)) {
      urlsToTry.push(githubRawByCommitUrl(gh, commitSha));
    }
    urlsToTry.push(url);

    let lastError = null;
    const attemptErrors = [];
    for (let i = 0; i < urlsToTry.length; i++) {
      const fetchUrl = urlsToTry[i];
      // Segunda URL (fallback raw original) sin condicionales para forzar contenido fresco.
      const headers = i === 0 ? rawHeaders : {};
      try {
        const res = await httpRequest(fetchUrl, timeoutMs, headers, fetchImpl);

        if (res.notModified) {
          const currentLocal = readLocalInfo(filePath, logger);
          const sentConditional = Boolean(headers["if-none-match"] || headers["if-modified-since"]);
          if (!sentConditional || !currentLocal || !localMatchesMeta(currentLocal, srcMeta)) {
            throw new Error("304 inesperado o archivo local no coincide con hash guardado");
          }
          ids = currentLocal.ids;
          updateSourceMeta(url, {
            etag: res.etag || srcMeta.etag || null,
            lastModified: res.lastModified || srcMeta.lastModified || null,
            commitSha: commitSha || srcMeta.commitSha || null,
            commitEtag,
          });
          if (logger && typeof logger.debug === "function") {
            logger.debug("[blacklist] sin cambios (304)", {
              source: fetchUrl,
              status: "not-modified",
              count: ids.size,
              commitSha: commitSha || srcMeta.commitSha || null,
            });
          }
          return {
            ok: true,
            source: url,
            status: "not-modified",
            unchanged: true,
            hashMatch: true,
            commitSha: commitSha || srcMeta.commitSha || null,
            count: ids.size,
          };
        }

        const body = String(res.body || "");
        if (!body.trim()) throw new Error("respuesta vacía");
        if (looksLikeHtml(body, res.contentType)) {
          throw new Error("la URL devolvió HTML en vez de lista (posible error/página intermedia)");
        }
        const parsedIds = parseBlacklist(body);
        if (parsedIds.size === 0) {
          throw new Error("lista sin user IDs válidos; no sobrescribo local");
        }

        const hashes = computeHashes(body, parsedIds);
        const localNow = readLocalInfo(filePath, logger);
        const hashMatchLocal = Boolean(localNow && localNow.contentHash === hashes.contentHash);
        const idsMatchLocal = Boolean(localNow && localNow.idsHash === hashes.idsHash);

        // Protección anti-CDN stale: si GitHub API está caída/rate-limited y el raw por branch devuelve
        // algo DISTINTO del último commit que verificamos por API, no degradamos el archivo local.
        const localIsLastVerifiedCommit = Boolean(
          localNow &&
            srcMeta.commitSha &&
            srcMeta.localContentHash === localNow.contentHash &&
            srcMeta.idsHash === localNow.idsHash
        );
        const unverifiedBranchConflict = Boolean(
          gh &&
            commitApiUnavailable &&
            fetchUrl === url &&
            localIsLastVerifiedCommit &&
            !idsMatchLocal
        );

        if (unverifiedBranchConflict) {
          ids = localNow.ids;
          updateSourceMeta(url, { commitEtag, lastBranchHashSeen: hashes.contentHash });
          if (logger && typeof logger.warn === "function") {
            logger.warn("[blacklist] raw de branch difiere del commit verificado con GitHub API caída; conservo commit verificado", {
              verifiedCommit: srcMeta.commitSha,
              localContentHash: localNow.contentHash,
              branchContentHash: hashes.contentHash,
            });
          }
          return {
            ok: true,
            source: url,
            status: "verified-local-kept",
            unchanged: true,
            hashMatch: false,
            keptVerifiedCommit: true,
            commitSha: srcMeta.commitSha,
            count: ids.size,
          };
        }

        let persisted = true;
        if (!idsMatchLocal || !localNow) {
          persisted = writeLocal(filePath, body, logger);
        } else if (logger && typeof logger.info === "function") {
          logger.info("[blacklist] contenido efectivo idéntico (hash de IDs coincide), no reescribo archivo", {
            source: fetchUrl,
            contentHashMatch: hashMatchLocal,
          });
        }

        // En memoria usamos lo descargado y verificado (y archivo local queda sincronizado en IDs).
        ids = hashes.ids;
        const unchanged = idsMatchLocal || hashMatchLocal;
        const wroteNow = persisted && (!unchanged);
        const diskContentHash = wroteNow ? hashes.contentHash : localNow ? localNow.contentHash : null;
        const effectiveCommitSha = unchanged ? commitSha || srcMeta.commitSha || null : commitSha || null;
        updateSourceMeta(url, {
          etag: res.etag || null,
          lastModified: res.lastModified || null,
          localContentHash: diskContentHash,
          remoteContentHash: hashes.contentHash,
          idsHash: hashes.idsHash,
          commitSha: effectiveCommitSha,
          commitEtag,
          updatedAt: Date.now(),
        });

        const status = unchanged
          ? (hashMatchLocal ? "hash-match" : "ids-match")
          : (commitSha && srcMeta.commitSha && srcMeta.commitSha !== commitSha ? "commit-updated" : "updated");

        if (unchanged) {
          if (logger && typeof logger.debug === "function") {
            logger.debug("[blacklist] sin cambios", {
              source: fetchUrl,
              status,
              count: ids.size,
              commitSha: effectiveCommitSha || undefined,
            });
          }
        } else if (logger && typeof logger.info === "function") {
          logger.info("[blacklist] lista actualizada", {
            source: fetchUrl,
            status,
            count: ids.size,
            commitSha: effectiveCommitSha || undefined,
          });
        }

        return {
          ok: true,
          source: url,
          status,
          unchanged,
          hashMatch: hashMatchLocal,
          idsMatch: idsMatchLocal,
          commitSha: effectiveCommitSha,
          persisted,
          count: ids.size,
        };
      } catch (error) {
        lastError = error;
        attemptErrors.push({ url: fetchUrl, error: error.message });
        if (logger && typeof logger.debug === "function") {
          logger.debug("[blacklist] intento de descarga falló", { url: fetchUrl, error: error.message });
        }
      }
    }

    const err = lastError || new Error("no se pudo descargar blacklist");
    err.attempts = attemptErrors;
    throw err;
  }

  async function refresh() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      if (!settings.remoteEnabled) {
        const local = readLocalInfo(filePath, logger);
        ids = local ? local.ids : new Set();
        return {
          ok: true,
          source: "local",
          status: "offline-local",
          unchanged: true,
          hashMatch: true,
          count: ids.size,
        };
      }

      const attempts = [primaryUrl, fallbackUrl].filter(Boolean);
      const failedSources = [];
      for (let i = 0; i < attempts.length; i++) {
        const url = attempts[i];
        try {
          const result = await fetchRemoteFromUrl(url);
          if (failedSources.length > 0) result.fallbackFrom = failedSources;
          return result;
        } catch (error) {
          failedSources.push({
            url,
            error: error.message,
            attempts: Array.isArray(error.attempts) ? error.attempts : undefined,
          });
        }
      }

      const local = readLocalInfo(filePath, logger);
      const keptPrevious = (!local || local.ids.size === 0) && ids.size > 0;
      if (local && local.ids.size > 0) {
        ids = local.ids;
      }
      const localHash = local ? local.contentHash : null;
      if (logger && typeof logger.warn === "function") {
        logger.warn("[blacklist] no se pudo actualizar desde remoto; usando archivo local", {
          source: "local-fallback",
          failed: failedSources,
          count: ids.size,
          file: filePath,
          contentHash: localHash,
          keptPrevious,
        });
      }
      return {
        ok: false,
        source: "local-fallback",
        status: "local-fallback",
        unchanged: true,
        hashMatch: keptPrevious ? null : true,
        contentHash: localHash,
        failed: failedSources,
        count: ids.size,
      };
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function enforce({ ctx, isBad = false }) {
    const user = ctx && ctx.user;
    const guild = ctx && ctx.guild;
    const userId = user && user.id ? String(user.id) : "";
    if (!isBlacklisted(userId)) return { blocked: false };

    const shouldBan = Boolean(guild) && (isBad || Boolean(settings.banEnabled));
    let banned = false;

    if (shouldBan && userId) {
      const reason = "Blacklisted del bot";
      const directBan = guild.members && typeof guild.members.ban === "function"
        ? () => guild.members.ban(userId, { reason })
        : null;
      const member = ctx.member && typeof ctx.member.ban === "function" ? ctx.member : null;
      const action = member
        ? () => member.ban({ reason })
        : directBan;
      if (action) {
        const result = await safeRun(action, {
          logger,
          label: "blacklist:ban",
          timeoutMs: 8000,
        });
        banned = result !== null;
      }
    }

    if (logger && typeof logger.warn === "function") {
      logger.warn("[blacklist] usuario bloqueado", {
        userId,
        guild: guild ? guild.id : null,
        isBad,
        banned,
        banEnabled: Boolean(settings.banEnabled),
      });
    }

    return { blocked: true, banned, message: message() };
  }

  function start() {
    const initial = refresh().catch((error) => {
      logger.warn("[blacklist] refresh inicial fallo", { error: error.message });
      return { ok: false, error: error.message };
    });
    if (settings.remoteEnabled) {
      timer = setInterval(() => {
        refresh().catch((error) => {
          logger.warn("[blacklist] refresh fallo", { error: error.message });
        });
      }, refreshMs);
      timer.unref?.();
    }
    return initial;
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return {
    isBlacklisted,
    refresh,
    enforce,
    start,
    stop,
    message,
    get size() {
      return ids.size;
    },
    get filePath() {
      return filePath;
    },
    get metaFilePath() {
      return metaFilePath;
    },
  };
}

module.exports = {
  createBlacklistManager,
  parseBlacklist,
  computeHashes,
  sha256Hex,
  parseGitHubUrl,
  DEFAULT_PRIMARY,
  DEFAULT_FALLBACK,
};
