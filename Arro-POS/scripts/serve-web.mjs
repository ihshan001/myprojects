#!/usr/bin/env node
/**
 * serve-web.mjs — static server for the exported web build (`expo export -p web`).
 *
 * Why not any plain file server: expo-sqlite's web SQLite runs in a Web Worker
 * backed by WASM + SharedArrayBuffer, which browsers only expose to
 * cross-origin-isolated pages. So every response carries COOP/COEP, and the
 * WASM file is served with the right MIME type.
 *
 * Also handles expo-router's deep links: unknown paths fall back to index.html.
 *
 * Usage: node scripts/serve-web.mjs [port] [dir]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? process.env.PORT ?? 8080);
const dir = path.resolve(root, process.argv[3] ?? 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let filePath = path.join(dir, url);

  // Never serve outside the export folder.
  if (!filePath.startsWith(dir)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const direct = path.join(dir, url, 'index.html');
    filePath = fs.existsSync(direct) ? direct : path.join(dir, 'index.html');
  }

  const body = fs.readFileSync(filePath);
  res.writeHead(200, {
    'content-type': MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
    // Required for SharedArrayBuffer inside the expo-sqlite web worker.
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
    'cross-origin-resource-policy': 'same-origin',
    // The preview is embedded in an iframe on another origin.
    'content-security-policy': "frame-ancestors *",
  });
  res.end(body);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Arro POS web build serving ${dir}`);
  console.log(`  http://0.0.0.0:${port}`);
});
