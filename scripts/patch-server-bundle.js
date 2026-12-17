import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const targetFile = path.resolve(__dirname, '../dist/server/server.js');
const wrapperFile = path.resolve(__dirname, '../dist/server/server.cjs');

if (!fs.existsSync(targetFile)) {
  console.error(`Error: Target file not found at ${targetFile}`);
  process.exit(1);
}

const runnerCode = `
// ==========================================
// Hostinger HTTP Server Wrapper (Auto-patched)
// ==========================================
import http from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);

// Static files are in dist/client, which is one level up and then client
const clientDir = path.resolve(_dirname, "../client");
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
    ".webmanifest": "application/manifest+json",
  };
  if (mimeTypes[ext]) {
    res.setHeader("Content-Type", mimeTypes[ext]);
  }
  // Service worker must be revalidated so updates roll out.
  if (filePath.endsWith("sw.js")) res.setHeader("Cache-Control", "no-cache");
  createReadStream(filePath).pipe(res);
  return true;
}

http.createServer(async (req, res) => {
  const protocol = req.headers["x-forwarded-proto"] || "http";
  const host = req.headers.host || "localhost";
  const parsedUrl = new URL(req.url, \`\${protocol}://\${host}\`);

  // Try serving static assets first
  const staticFile = path.join(
    clientDir,
    parsedUrl.pathname === "/" ? "index.html" : parsedUrl.pathname,
  );
  if (serveStatic(req, res, staticFile)) return;

  // Otherwise, wrap request for TanStack Start SSR Handler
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
    const webResponse = await (typeof server !== "undefined" ? server : server_default).fetch(webRequest);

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
  } catch (err) {
    console.error("Error handling request:", err);
    res.statusCode = 500;
    res.end("Internal Server Error");
  }
}).listen(port, () => {
  console.log(\`HTTP server running on port \${port}\`);
});
`;

// Append runner code to server.js
fs.appendFileSync(targetFile, runnerCode);
console.log('Successfully patched dist/server/server.js!');

// Create server.cjs CommonJS wrapper
const cjsWrapperContent = `// server.cjs
// This is a CommonJS wrapper for Phusion Passenger on Hostinger.
// It loads the patched ES Module server.js dynamically.
import('./server.js')
  .catch((err) => {
    console.error('Error starting server via ESM wrapper:', err);
  });
`;

fs.writeFileSync(wrapperFile, cjsWrapperContent);
console.log('Successfully generated dist/server/server.cjs wrapper!');
