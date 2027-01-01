import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const args = process.argv.slice(2);

function getArgValue(prefix) {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const PORT = Number(getArgValue("--port=") ?? process.env.PREVIEW_PORT ?? 4173);
const RAW_BASE = getArgValue("--base=") ?? process.env.VITE_BASE_PATH ?? "/Game/";
const BASE_PREFIX =
  RAW_BASE === "/" ? "" : `/${RAW_BASE.replace(/^\/+|\/+$/g, "")}`;
const DIST_DIR = path.resolve(process.cwd(), "dist");

const INDEX_FILE = path.join(DIST_DIR, "index.html");
const NOT_FOUND_FILE = path.join(DIST_DIR, "404.html");

if (!fs.existsSync(INDEX_FILE)) {
  console.error(
    `[preview-static] Production build not found at ${INDEX_FILE}. Run "npm run build" first.`
  );
  process.exit(1);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function sendFile(res, statusCode, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
  const body = fs.readFileSync(filePath);
  res.writeHead(statusCode, {
    "Content-Type": contentType,
    "Content-Length": body.length,
    "Cache-Control": "no-cache",
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  if (
    BASE_PREFIX &&
    pathname !== BASE_PREFIX &&
    !pathname.startsWith(`${BASE_PREFIX}/`)
  ) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const relativePath = BASE_PREFIX
    ? pathname.slice(BASE_PREFIX.length)
    : pathname;

  if (relativePath === "" || relativePath === "/") {
    sendFile(res, 200, INDEX_FILE);
    return;
  }

  const safeRel = relativePath.replace(/^\/+/, "");
  const candidate = path.resolve(DIST_DIR, safeRel);
  const insideDist =
    candidate === DIST_DIR || candidate.startsWith(`${DIST_DIR}${path.sep}`);

  if (insideDist && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    sendFile(res, 200, candidate);
    return;
  }

  // Mirror GitHub Pages static hosting behavior: serve 404.html with HTTP 404
  if (fs.existsSync(NOT_FOUND_FILE)) {
    sendFile(res, 404, NOT_FOUND_FILE);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not Found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[preview-static] Serving ${DIST_DIR} at http://127.0.0.1:${PORT}${BASE_PREFIX || "/"}`
  );
});
