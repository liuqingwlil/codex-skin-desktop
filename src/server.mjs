import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

import { publicSkin } from "./registry.mjs";

const webRoot = fileURLToPath(new URL("../web/", import.meta.url));
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif"
};

function json(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(body);
}

function errorJson(response, status, message) {
  json(response, status, { error: { message } });
}

async function bodyJson(request, limit = 16_384) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("request body too large"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw Object.assign(new Error("invalid JSON body"), { status: 400 }); }
}

function sendFile(response, path, contentType) {
  response.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": path.includes("/api/") ? "no-store" : "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'"
  });
  createReadStream(path).pipe(response);
}

export function createHubServer({ discovery, service, host = "127.0.0.1", port = 4318, token = randomBytes(24).toString("hex") }) {
  const skins = new Map(discovery.skins.map((skin) => [skin.id, skin]));
  let activePort = port;
  const server = createServer(async (request, response) => {
    try {
      const origin = `http://${host}:${activePort}`;
      const url = new URL(request.url, origin);
      if (request.method === "GET" && url.pathname === "/") {
        const template = await readFile(join(webRoot, "index.html"), "utf8");
        const body = template.replace("__CODEX_SKIN_HUB_TOKEN__", token);
        response.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": Buffer.byteLength(body),
          "Cache-Control": "no-store",
          "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'",
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff"
        });
        response.end(body);
        return;
      }
      if (request.method === "GET" && ["/app.js", "/styles.css"].includes(url.pathname)) {
        sendFile(response, join(webRoot, url.pathname.slice(1)), TYPES[extname(url.pathname)]);
        return;
      }
      if (request.method === "GET" && url.pathname === "/api/v1/skins") {
        json(response, 200, { skins: discovery.skins.map(publicSkin), warnings: discovery.warnings });
        return;
      }
      if (request.method === "GET" && url.pathname === "/api/v1/state") {
        json(response, 200, { state: await service.status() });
        return;
      }
      const previewMatch = url.pathname.match(/^\/api\/v1\/skins\/([^/]+)\/preview$/);
      if (request.method === "GET" && previewMatch) {
        const skin = skins.get(decodeURIComponent(previewMatch[1]));
        if (!skin?.previewPath) return errorJson(response, 404, "preview not found");
        const info = await stat(skin.previewPath);
        if (!info.isFile()) return errorJson(response, 404, "preview not found");
        sendFile(response, skin.previewPath, TYPES[extname(skin.previewPath).toLowerCase()] ?? "application/octet-stream");
        return;
      }
      if (request.method === "POST" && url.pathname === "/api/v1/switch") {
        if (request.headers.origin !== origin || request.headers["x-codex-skin-token"] !== token) {
          return errorJson(response, 403, "invalid request origin or token");
        }
        const body = await bodyJson(request);
        if (body.skinId !== null && typeof body.skinId !== "string") return errorJson(response, 400, "skinId must be a string or null");
        const result = await service.switchTo(body.skinId ?? null);
        json(response, 200, result);
        return;
      }
      errorJson(response, 404, "not found");
    } catch (error) {
      errorJson(response, error.status ?? 500, error.message);
    }
  });
  return {
    host,
    get port() { return activePort; },
    get url() { return `http://${host}:${activePort}`; },
    server,
    listen: () => new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        activePort = server.address().port;
        resolve();
      });
    }),
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  };
}

export function openBrowser(url, os = process.platform) {
  const command = os === "darwin" ? ["open", [url]] : os === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  const child = spawn(command[0], command[1], { detached: true, stdio: "ignore", shell: false });
  child.unref();
}
