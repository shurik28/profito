import http from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Define __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientDir = path.join(__dirname, "dist/client");
const serverBundle = await import("./dist/server/server.js");

const port = process.env.PORT || 3000;

function serveStatic(req, res, filePath) {
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) return false;

  const ext = path.extname(filePath);
  const mimeTypes = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".txt": "text/plain",
  };

  if (mimeTypes[ext]) {
    res.setHeader("Content-Type", mimeTypes[ext]);
  }

  createReadStream(filePath).pipe(res);
  return true;
}

// Security headers for every response. The service is private: also ask crawlers not to index it.
const SECURITY_HEADERS = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  const protocol = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers.host || "localhost";
  const parsedUrl = new URL(req.url, `${protocol}://${host}`);

  // 1. Hostinger recommended static file serving
  const staticFile = path.join(
    clientDir,
    parsedUrl.pathname === "/" ? "index.html" : parsedUrl.pathname,
  );
  if (serveStatic(req, res, staticFile)) return;

  // 2. TanStack Start SSR Handler wrapper
  const headers = new Headers();
  for (const [key, val] of Object.entries(req.headers)) {
    if (val !== undefined) {
      if (Array.isArray(val)) {
        val.forEach((v) => headers.append(key, v));
      } else {
        headers.set(key, val);
      }
    }
  }

  let body = null;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const buffers = [];
    for await (const chunk of req) {
      buffers.push(chunk);
    }
    body = Buffer.concat(buffers);
  }

  const webRequest = new Request(parsedUrl.toString(), {
    method: req.method,
    headers,
    body: body || undefined,
    duplex: body ? "half" : undefined,
  });

  try {
    // Call the TanStack Start server fetch handler
    const webResponse = await serverBundle.default.fetch(webRequest);

    res.statusCode = webResponse.status;
    res.statusMessage = webResponse.statusText;
    webResponse.headers.forEach((val, key) => {
      res.setHeader(key, val);
    });

    if (webResponse.body) {
      const reader = webResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
    res.end();
  } catch (error) {
    res.statusCode = 500;
    res.end("Internal Server Error");
    console.error("SSR Error:", error);
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Server listening on ${port}`);
});
