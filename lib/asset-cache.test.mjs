// SPDX-License-Identifier: MIT
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, utimes, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  resolveDevMode,
  etagMatches,
  createFileAssetCache,
} from "./asset-cache.js";
import { resolveOverlaySource } from "./index.js";
import { createDevServer } from "../server.js";

describe("resolveDevMode & etagMatches", () => {
  it("resolves dev mode from explicit override, env flags, and node_modules path", () => {
    assert.equal(resolveDevMode(true, { env: { NODE_ENV: "production" } }), true);
    assert.equal(resolveDevMode(false, { env: { DSH_REDLINE_DEV: "1" } }), false);
    assert.equal(resolveDevMode(undefined, { env: { DSH_REDLINE_DEV: "1" } }), true);
    assert.equal(resolveDevMode(undefined, { env: { DSH_REDLINE_DEV: "0" } }), false);
    assert.equal(resolveDevMode(undefined, { env: { NODE_ENV: "production" } }), false);
    assert.equal(resolveDevMode(undefined, { env: { NODE_ENV: "development" } }), true);
    assert.equal(resolveDevMode(undefined, { env: {}, rootDir: "/repo/dsh-redline" }), true);
    assert.equal(resolveDevMode(undefined, { env: {}, rootDir: "/app/node_modules/dsh-redline" }), false);
  });

  it("matches strong, weak, multi-tag, and wildcard If-None-Match headers safely", () => {
    assert.equal(etagMatches(`"abc123"`, `"abc123"`), true);
    assert.equal(etagMatches(`W/"abc123"`, `"abc123"`), true);
    assert.equal(etagMatches(`"zzz", W/"abc123", "yyy"`, `"abc123"`), true);
    assert.equal(etagMatches("*", `"abc123"`), true);
    assert.equal(etagMatches(`"other"`, `"abc123"`), false);
    assert.equal(etagMatches("", `"abc123"`), false);
    assert.equal(etagMatches(`"${"a".repeat(600)}"`, `"abc123"`), false);
  });
});

describe("createFileAssetCache (mtime invalidation, coalescing, LRU)", () => {
  it("invalidates in-memory cache immediately when file mtime/size changes in dev mode", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "dsh-asset-cache-"));
    const file = path.join(dir, "overlay.js");
    try {
      await writeFile(file, "/* v1 */ console.log(1);", "utf8");
      const cache = createFileAssetCache({ dev: true, maxEntries: 8 });

      const first = await cache.get(file);
      assert.equal(first.text, "/* v1 */ console.log(1);");
      assert.equal(cache.getStats().misses, 1);
      assert.equal(cache.getStats().reloads, 0);

      // Unchanged file hits memory cache after fast stat check (no re-read)
      const second = await cache.get(file);
      assert.equal(second, first);
      assert.equal(cache.getStats().hits, 1);
      assert.equal(cache.getStats().statChecks, 1);

      // Simulate rebuild with same byte length & explicit mtime bump
      await writeFile(file, "/* v2 */ console.log(2);", "utf8");
      const future = new Date(Date.now() + 5000);
      await utimes(file, future, future);

      const third = await cache.get(file);
      assert.equal(third.text, "/* v2 */ console.log(2);");
      assert.notEqual(third.etag, first.etag);
      assert.equal(cache.getStats().reloads, 1);

      // Deleting the file evicts stale entry and rejects cleanly
      await unlink(file);
      await assert.rejects(() => cache.get(file));
      assert.equal(cache.size(), 0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("skips stat syscalls in production mode until explicitly invalidated", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "dsh-asset-prod-"));
    const file = path.join(dir, "bundle.js");
    try {
      await writeFile(file, "const v = 1;", "utf8");
      const cache = createFileAssetCache({ dev: false });

      const a = await cache.get(file);
      await writeFile(file, "const v = 2222;", "utf8");

      const b = await cache.get(file);
      assert.equal(b.text, "const v = 1;");
      assert.equal(cache.getStats().statChecks, 0);
      assert.equal(cache.getStats().hits, 1);

      cache.invalidate(file);
      const c = await cache.get(file);
      assert.equal(c.text, "const v = 2222;");
      assert.notEqual(c.etag, a.etag);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("coalesces concurrent loads into a single disk read and enforces LRU eviction", async () => {
    let readCount = 0;
    const fakeStat = async (p) => ({
      isFile: () => true,
      size: 12n,
      mtimeMs: 1700000000000n,
      mtimeNs: 1700000000000000000n,
      ctimeNs: 1700000000000000000n,
      _p: p,
    });
    const fakeRead = async (p) => {
      readCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      return Buffer.from(`data:${path.basename(p)}`);
    };

    const cache = createFileAssetCache({
      dev: false,
      maxEntries: 2,
      statFn: fakeStat,
      readFileFn: fakeRead,
    });

    const [r1, r2, r3] = await Promise.all([
      cache.get("/virtual/a.js"),
      cache.get("/virtual/a.js"),
      cache.get("/virtual/a.js"),
    ]);
    assert.equal(readCount, 1, "concurrent reads must coalesce into 1 disk read");
    assert.equal(r1.etag, r2.etag);
    assert.equal(r2.etag, r3.etag);

    await cache.get("/virtual/b.js");
    await cache.get("/virtual/c.js");
    assert.equal(cache.size(), 2);
    assert.equal(cache.getStats().evictions, 1);
  });
});

describe("HTTP hot-reload & ETag/304 integration across server.js and lib/index.js", () => {
  it("serves ETag + 304 Not Modified + HEAD cleanly for overlay, chunks, client.js, and demo HTML", async () => {
    const instance = await createDevServer({ port: 0, host: "127.0.0.1", redlinePort: 48260, dev: true });
    const base = `http://127.0.0.1:${instance.port}`;
    try {
      assert.equal(instance.devMode, true);
      assert.equal(instance.redlineServer.devMode, true);

      // 1. resolveOverlaySource works directly in dev mode
      const directOverlay = await resolveOverlaySource({ dev: true });
      assert.ok(directOverlay.length > 10000);

      // 2. /.lr/overlay.js -> 200 with ETag, then 304 on If-None-Match, and empty body on HEAD
      const ov1 = await fetch(`${base}/.lr/overlay.js`);
      assert.equal(ov1.status, 200);
      const ovEtag = ov1.headers.get("etag");
      assert.ok(ovEtag && ovEtag.startsWith('"'));
      assert.equal(ov1.headers.get("cache-control"), "no-cache");
      const ovBody = await ov1.text();
      assert.equal(ovBody.length, directOverlay.length);

      const ov304 = await fetch(`${base}/.lr/overlay.js`, { headers: { "if-none-match": ovEtag } });
      assert.equal(ov304.status, 304);
      assert.equal(await ov304.text(), "");

      const ovHead = await fetch(`${base}/.lr/overlay.js`, { method: "HEAD" });
      assert.equal(ovHead.status, 200);
      assert.equal(ovHead.headers.get("etag"), ovEtag);
      assert.equal(await ovHead.text(), "");

      // 3. Lazy chunk /.lr/chunks/draw.js -> 200 with ETag, then 304
      const ch1 = await fetch(`${base}/.lr/chunks/draw.js`);
      assert.equal(ch1.status, 200);
      const chEtag = ch1.headers.get("etag");
      assert.ok(chEtag);
      const ch304 = await fetch(`${base}/.lr/chunks/draw.js`, { headers: { "if-none-match": chEtag } });
      assert.equal(ch304.status, 304);

      // 4. server.js static cache for / and /demo/client.js -> 200 then 304
      const home1 = await fetch(`${base}/`);
      assert.equal(home1.status, 200);
      const homeEtag = home1.headers.get("etag");
      assert.ok(homeEtag);
      const home304 = await fetch(`${base}/`, { headers: { "if-none-match": homeEtag } });
      assert.equal(home304.status, 304);
      assert.equal(await home304.text(), "");

      const client1 = await fetch(`${base}/demo/client.js`);
      assert.equal(client1.status, 200);
      const clientEtag = client1.headers.get("etag");
      assert.ok(clientEtag);
      const client304 = await fetch(`${base}/demo/client.js`, { headers: { "if-none-match": clientEtag } });
      assert.equal(client304.status, 304);
    } finally {
      await instance.close();
    }
  });
});
