import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import server from './dist/server/server.js';

const PORT = process.env.PORT || 3000;
const CLIENT_DIR = join(process.cwd(), 'dist', 'client');

// Simple MIME type map for static asset serving if needed
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain'
};

createServer(async (req, res) => {
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers.host || 'localhost';
  const parsedUrl = new URL(req.url, `${protocol}://${host}`);

  // 1. Serve static files from dist/client if they exist (fallback for local testing / direct hits)
  const filePath = join(CLIENT_DIR, parsedUrl.pathname);
  if (existsSync(filePath) && !filePath.endsWith('/') && !parsedUrl.pathname.includes('..')) {
    try {
      const ext = parsedUrl.pathname.slice(parsedUrl.pathname.lastIndexOf('.'));
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.end(readFileSync(filePath));
      return;
    } catch (e) {
      // Fall through if file read fails
    }
  }

  // 2. Handle SSR and server functions via TanStack Start fetch handler
  const headers = new Headers();
  for (const [key, val] of Object.entries(req.headers)) {
    if (val !== undefined) {
      if (Array.isArray(val)) {
        val.forEach(v => headers.append(key, v));
      } else {
        headers.set(key, val);
      }
    }
  }

  let body = null;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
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
    duplex: body ? 'half' : undefined
  });

  try {
    const webResponse = await server.fetch(webRequest);
    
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
    console.error('Error handling request:', err);
    res.statusCode = 500;
    res.end('Internal Server Error');
  }
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
});
