"use strict";

const fs = require("fs");
const fsp = require("fs/promises");
const http = require("http");
const path = require("path");
const { URL } = require("url");

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const STORAGE_ROOT = path.resolve(process.env.FLYINGMOUSE_STORAGE_DIR || path.join(ROOT, "storage"));
const STORAGE = Object.freeze({
  root: STORAGE_ROOT,
  runtime: path.join(STORAGE_ROOT, "runtime"),
  uploads: path.join(STORAGE_ROOT, "runtime", "uploads"),
  converted: path.join(STORAGE_ROOT, "runtime", "converted"),
  tmp: path.join(STORAGE_ROOT, "tmp"),
  home: path.join(STORAGE_ROOT, "home"),
  cache: path.join(STORAGE_ROOT, "cache"),
  config: path.join(STORAGE_ROOT, "config"),
  logs: path.join(STORAGE_ROOT, "logs"),
  webLog: path.join(STORAGE_ROOT, "logs", "fmthive.log"),
  engineLog: path.join(STORAGE_ROOT, "logs", "flyingmouse-format-debug.log")
});

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const ENGINE_ROOT = path.resolve(process.env.FLYINGMOUSE_ROOT || path.join(ROOT, "engine"));
const MAX_BODY_BYTES = Number(process.env.MAX_BODY_BYTES || 576716800);
const REQUEST_TIMEOUT_MS = Number(process.env.REQUEST_TIMEOUT_MS || 1200000);
const API_RATE_LIMIT = Math.max(1, Number(process.env.API_RATE_LIMIT || 60));
const CONVERT_RATE_LIMIT = Math.max(1, Number(process.env.CONVERT_RATE_LIMIT || 12));
const RATE_WINDOW_MS = 60_000;
const TRUST_PROXY = ["1", "true", "yes"].includes(String(process.env.TRUST_PROXY || "").toLowerCase());

let enginePort = null;
let engineStartError = null;
let shuttingDown = false;
const buckets = new Map();

function ensureStorage() {
  for (const dir of Object.values(STORAGE)) {
    if (typeof dir === "string" && !path.extname(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  fs.mkdirSync(STORAGE.logs, { recursive: true });
}

function log(level, message) {
  try {
    ensureStorage();
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    fs.appendFileSync(STORAGE.webLog, line, "utf8");
  } catch {
    // Logging must never take the site down.
  }
}

function setEngineEnvironment() {
  ensureStorage();
  process.env.FLYINGMOUSE_RUNTIME_DIR = STORAGE.runtime;
  process.env.FLYINGMOUSE_LOG_FILE = STORAGE.engineLog;
  process.env.TMPDIR = STORAGE.tmp;
  process.env.TMP = STORAGE.tmp;
  process.env.TEMP = STORAGE.tmp;
  process.env.HOME = STORAGE.home;
  process.env.XDG_CACHE_HOME = STORAGE.cache;
  process.env.XDG_CONFIG_HOME = STORAGE.config;

  process.env.FLYINGMOUSE_FFMPEG_PATH ||= "/usr/bin/ffmpeg";
  process.env.FLYINGMOUSE_LIBREOFFICE_PATH ||= fs.existsSync("/usr/bin/soffice") ? "/usr/bin/soffice" : "/usr/bin/libreoffice";
  process.env.FLYINGMOUSE_PDFTOPPM_PATH ||= "/usr/bin/pdftoppm";
  process.env.FLYINGMOUSE_TESSDATA_PATH ||= "/usr/share/tesseract/tessdata";
  process.env.FLYINGMOUSE_QPDF_PATH ||= "/usr/bin/qpdf";
  if (fs.existsSync("/usr/bin/dcraw")) process.env.FLYINGMOUSE_DCRAW_PATH ||= "/usr/bin/dcraw";
}

async function startEngine() {
  setEngineEnvironment();
  const entry = path.join(ENGINE_ROOT, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(`找不到 FlyingMouse Format 引擎：${entry}\n请运行 bash install-bt-native.sh，或把原项目放到 engine/ 目录。`);
  }
  delete require.cache[require.resolve(entry)];
  const engine = require(entry);
  if (!engine || typeof engine.startServer !== "function") {
    throw new Error("FlyingMouse Format engine/server.js 没有导出 startServer()。请更新 engine。 ");
  }
  const started = await engine.startServer(0);
  enginePort = started.port;
  log("INFO", `FlyingMouse engine ready at 127.0.0.1:${enginePort}`);
  return started.server;
}

function securityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
}

function json(res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  securityHeaders(res);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function clientIp(req) {
  if (TRUST_PROXY) {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (forwarded) return forwarded;
    const real = String(req.headers["x-real-ip"] || "").trim();
    if (real) return real;
  }
  return req.socket.remoteAddress || "unknown";
}

function rateLimited(req, limit, kind) {
  const now = Date.now();
  const key = `${kind}:${clientIp(req)}`;
  const current = buckets.get(key);
  if (!current || now - current.started >= RATE_WINDOW_MS) {
    buckets.set(key, { started: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS * 3;
  for (const [key, value] of buckets.entries()) {
    if (value.started < cutoff) buckets.delete(key);
  }
}, RATE_WINDOW_MS).unref();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

async function serveStatic(req, res, pathname) {
  let relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  try { relative = decodeURIComponent(relative); } catch { return json(res, 400, { error: "Bad path" }); }
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    return json(res, 403, { error: "Forbidden" });
  }
  let stat;
  try { stat = await fsp.stat(filePath); } catch { stat = null; }
  if (!stat || !stat.isFile()) return json(res, 404, { error: "Not found" });

  securityHeaders(res);
  res.setHeader("Content-Type", MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream");
  res.setHeader("Cache-Control", path.basename(filePath) === "index.html" ? "no-cache" : "public, max-age=3600");
  res.setHeader("Content-Length", stat.size);
  fs.createReadStream(filePath).pipe(res);
}

function proxyToEngine(req, res, pathname) {
  if (!enginePort) return json(res, 503, { error: engineStartError?.message || "转换引擎尚未就绪。" });

  const isApi = pathname.startsWith("/api/");
  const isConvert = pathname.startsWith("/api/convert") || pathname === "/api/merge-pdfs";
  if (isApi && rateLimited(req, isConvert ? CONVERT_RATE_LIMIT : API_RATE_LIMIT, isConvert ? "convert" : "api")) {
    return json(res, 429, { error: "请求过于频繁，请稍后再试。" });
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength && contentLength > MAX_BODY_BYTES) {
    req.resume();
    return json(res, 413, { error: "上传内容超过服务器允许的大小。" });
  }

  const headers = { ...req.headers };
  delete headers.origin;
  delete headers.referer;
  delete headers["x-forwarded-host"];
  delete headers["x-forwarded-proto"];
  headers.host = `127.0.0.1:${enginePort}`;

  const upstream = http.request({
    host: "127.0.0.1",
    port: enginePort,
    method: req.method,
    path: req.url,
    headers,
    timeout: REQUEST_TIMEOUT_MS
  }, (upRes) => {
    securityHeaders(res);
    for (const [name, value] of Object.entries(upRes.headers)) {
      if (value !== undefined && !["content-security-policy", "x-frame-options"].includes(name.toLowerCase())) {
        try { res.setHeader(name, value); } catch { /* ignore invalid upstream header */ }
      }
    }
    res.statusCode = upRes.statusCode || 502;
    upRes.pipe(res);
  });

  upstream.on("timeout", () => upstream.destroy(new Error("转换请求超时。")));
  upstream.on("error", (error) => {
    log("ERROR", `Proxy failed ${req.method} ${pathname}: ${error.message}`);
    if (!res.headersSent) json(res, 502, { error: error.message || "转换引擎连接失败。" });
    else res.destroy();
  });

  let received = 0;
  req.on("data", (chunk) => {
    received += chunk.length;
    if (received > MAX_BODY_BYTES) {
      upstream.destroy();
      if (!res.headersSent) json(res, 413, { error: "上传内容超过服务器允许的大小。" });
      req.destroy();
    }
  });
  req.pipe(upstream);
}

async function handler(req, res) {
  ensureStorage();
  const url = new URL(req.url, "http://localhost");
  const pathname = url.pathname;

  if (pathname === "/healthz") {
    return json(res, enginePort ? 200 : 503, {
      ok: Boolean(enginePort),
      engine: enginePort ? "ready" : "unavailable",
      ...(enginePort ? { enginePort } : { error: engineStartError?.message || "engine unavailable" })
    });
  }
  if (pathname === "/api/web-info") {
    return json(res, 200, {
      name: "FmtHive",
      storage: "storage/",
      engineSource: "LaoFeng-mouse/flyingmouse-format",
      engineStatus: enginePort ? "ready" : "unavailable"
    });
  }
  if (pathname.startsWith("/api/") || pathname.startsWith("/downloads/") || pathname.startsWith("/previews/")) {
    return proxyToEngine(req, res, pathname);
  }
  if (!["GET", "HEAD"].includes(req.method)) return json(res, 405, { error: "Method not allowed" });
  return serveStatic(req, res, pathname);
}

async function main() {
  ensureStorage();
  let engineServer;
  try {
    engineServer = await startEngine();
  } catch (error) {
    engineStartError = error;
    log("ERROR", error.stack || error.message || String(error));
  }

  const webServer = http.createServer(handler);
  webServer.requestTimeout = REQUEST_TIMEOUT_MS;
  webServer.headersTimeout = 65_000;
  webServer.keepAliveTimeout = 5_000;
  webServer.listen(PORT, HOST, () => {
    log("INFO", `FmtHive listening on http://${HOST}:${PORT}; engine=${enginePort || "unavailable"}`);
    console.log(`FmtHive listening on http://${HOST}:${PORT}`);
  });

  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    log("INFO", `Shutting down (${signal})`);
    webServer.close(() => {});
    if (engineServer) engineServer.close(() => {});
    setTimeout(() => process.exit(0), 500).unref();
  }
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
