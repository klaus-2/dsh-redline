// SPDX-License-Identifier: MIT
// Smart mtime/size-validated in-memory file cache with strong content ETags,
// in-flight read deduplication, bounded LRU eviction, and HTTP 304 support.

import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_IF_NONE_MATCH_LENGTH = 512;

export function resolveDevMode(explicit, opts = {}) {
  if (typeof explicit === "boolean") return explicit;
  const env = opts.env ?? process.env;
  const flag = typeof env?.DSH_REDLINE_DEV === "string" ? env.DSH_REDLINE_DEV.trim().toLowerCase() : "";
  if (flag === "1" || flag === "true" || flag === "yes") return true;
  if (flag === "0" || flag === "false" || flag === "no") return false;

  const nodeEnv = typeof env?.NODE_ENV === "string" ? env.NODE_ENV.trim().toLowerCase() : "";
  if (nodeEnv === "production") return false;
  if (nodeEnv === "development" || nodeEnv === "test") return true;

  let resolvedPath = "";
  if (typeof opts.rootDir === "string" && opts.rootDir !== "") {
    resolvedPath = path.resolve(opts.rootDir);
  } else if (typeof opts.moduleUrl === "string" && opts.moduleUrl !== "") {
    try {
      resolvedPath = fileURLToPath(opts.moduleUrl);
    } catch {
      resolvedPath = "";
    }
  }
  if (resolvedPath !== "") {
    const segments = resolvedPath.split(path.sep);
    return !segments.includes("node_modules");
  }
  return false;
}

export function computeWeakOrStrongEtag(buffer) {
  const digest = createHash("sha256").update(buffer).digest("hex").slice(0, 16);
  return `"${digest}"`;
}

function normalizeEtagToken(token) {
  const trimmed = token.trim();
  if (trimmed.startsWith("W/") || trimmed.startsWith("w/")) {
    return trimmed.slice(2).trim();
  }
  return trimmed;
}

export function etagMatches(ifNoneMatchHeader, etag) {
  if (typeof ifNoneMatchHeader !== "string" || typeof etag !== "string") return false;
  if (ifNoneMatchHeader === "" || etag === "" || ifNoneMatchHeader.length > MAX_IF_NONE_MATCH_LENGTH) {
    return false;
  }
  const trimmed = ifNoneMatchHeader.trim();
  if (trimmed === "*") return true;
  const target = normalizeEtagToken(etag);
  const parts = trimmed.split(",");
  for (let i = 0; i < parts.length; i += 1) {
    if (normalizeEtagToken(parts[i]) === target) return true;
  }
  return false;
}

export function createFileAssetCache(options = {}) {
  const defaultDev = resolveDevMode(options.dev, {
    env: options.env,
    moduleUrl: options.moduleUrl,
    rootDir: options.rootDir
  });
  const maxEntries = Number.isInteger(options.maxEntries) && options.maxEntries > 0 ? options.maxEntries : 64;
  const statFn = typeof options.statFn === "function" ? options.statFn : stat;
  const readFileFn = typeof options.readFileFn === "function" ? options.readFileFn : readFile;

  const entries = new Map();
  const inFlight = new Map();
  const stats = {
    hits: 0,
    misses: 0,
    reloads: 0,
    statChecks: 0,
    evictions: 0
  };

  function touchLru(key, entry) {
    entries.delete(key);
    entries.set(key, entry);
    while (entries.size > maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey === undefined) break;
      entries.delete(oldestKey);
      stats.evictions += 1;
    }
  }

  function makeEntry(buffer, info) {
    let cachedText = null;
    const mtimeMs = Number(info.mtimeMs);
    return {
      buffer,
      get text() {
        if (cachedText === null) cachedText = buffer.toString("utf8");
        return cachedText;
      },
      size: info.size,
      mtimeMs,
      mtimeNs: info.mtimeNs,
      ctimeNs: info.ctimeNs,
      etag: computeWeakOrStrongEtag(buffer),
      lastModified: new Date(Number.isFinite(mtimeMs) ? mtimeMs : Date.now()).toUTCString()
    };
  }

  async function loadFromDisk(key, hadExisting) {
    const existingPromise = inFlight.get(key);
    if (existingPromise !== undefined) return existingPromise;

    const promise = (async () => {
      const info = await statFn(key, { bigint: true });
      if (typeof info.isFile === "function" && !info.isFile()) {
        const err = new Error(`EISDIR: not a regular file: ${key}`);
        err.code = "EISDIR";
        throw err;
      }
      const buffer = await readFileFn(key);
      const entry = makeEntry(Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer), info);
      touchLru(key, entry);
      if (hadExisting) {
        stats.reloads += 1;
      } else {
        stats.misses += 1;
      }
      return entry;
    })();

    inFlight.set(key, promise);
    try {
      return await promise;
    } finally {
      if (inFlight.get(key) === promise) {
        inFlight.delete(key);
      }
    }
  }

  async function get(filePath, reqOptions = {}) {
    const key = path.resolve(filePath);
    const checkMtime = typeof reqOptions.dev === "boolean" ? reqOptions.dev : defaultDev;
    const cached = entries.get(key);

    if (cached !== undefined) {
      if (!checkMtime) {
        touchLru(key, cached);
        stats.hits += 1;
        return cached;
      }
      stats.statChecks += 1;
      let info;
      try {
        info = await statFn(key, { bigint: true });
      } catch (error) {
        entries.delete(key);
        throw error;
      }
      if (
        info.mtimeNs === cached.mtimeNs &&
        info.size === cached.size &&
        info.ctimeNs === cached.ctimeNs
      ) {
        touchLru(key, cached);
        stats.hits += 1;
        return cached;
      }
      return loadFromDisk(key, true);
    }

    return loadFromDisk(key, false);
  }

  async function getText(filePath, reqOptions = {}) {
    const entry = await get(filePath, reqOptions);
    return entry.text;
  }

  function invalidate(filePath) {
    if (typeof filePath !== "string" || filePath === "") return false;
    return entries.delete(path.resolve(filePath));
  }

  function clear() {
    entries.clear();
  }

  return {
    get,
    getText,
    invalidate,
    clear,
    isDev: () => defaultDev,
    size: () => entries.size,
    getStats: () => ({ ...stats })
  };
}

export function sendCachedAsset(req, res, entry, opts = {}) {
  const contentType = typeof opts.contentType === "string" ? opts.contentType : "application/octet-stream";
  const cacheControl = typeof opts.cacheControl === "string" ? opts.cacheControl : "no-cache";
  const extraHeaders = opts.extraHeaders && typeof opts.extraHeaders === "object" ? opts.extraHeaders : {};
  const ifNoneMatch = typeof req?.headers?.["if-none-match"] === "string" ? req.headers["if-none-match"] : "";

  const baseHeaders = {
    etag: entry.etag,
    "last-modified": entry.lastModified,
    "cache-control": cacheControl,
    ...extraHeaders
  };

  if ((req?.method === "GET" || req?.method === "HEAD") && etagMatches(ifNoneMatch, entry.etag)) {
    res.writeHead(304, baseHeaders);
    res.end();
    return 304;
  }

  res.writeHead(200, {
    "content-type": contentType,
    "content-length": String(entry.buffer.length),
    ...baseHeaders
  });
  res.end(req?.method === "HEAD" ? undefined : entry.buffer);
  return 200;
}
