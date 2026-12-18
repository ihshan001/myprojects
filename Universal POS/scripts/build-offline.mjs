import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const dist = 'dist';
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]))).flat();
}
const paths = (await files(dist)).sort();
const hash = createHash('sha256');
for (const path of paths) { hash.update(path); hash.update(await readFile(path)); }
const cache = `universal-pos-demo-${hash.digest('hex').slice(0, 16)}`;
const urls = paths.map(path => '/' + relative(dist, path).split(sep).join('/'));
const worker = `const CACHE = ${JSON.stringify(cache)};\nconst ASSETS = ${JSON.stringify(urls)};\n` + `
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('universal-pos-demo-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html', { ignoreVary: true }))));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true })).then(cached => cached || fetch(request)));
});
`;
await writeFile(join(dist, 'sw.js'), worker);
console.log(`Offline demo shell: ${urls.length} files cached as ${cache}`);
