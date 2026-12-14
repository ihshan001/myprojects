/**
 * Browse the PHP product without a web server.
 *
 * cPanel runs the real front controller, public/index.php, under Apache. This
 * harness lets that same product be clicked through here: it serves
 * site/public over HTTP and runs every request through the real bootstrap, so
 * what you see is the PHP site, not a mock of it.
 *
 *   node tools/php-dev-server.cjs           # http://0.0.0.0:8080
 *   PORT=9000 node tools/php-dev-server.cjs
 *
 * First boot builds the demo database from database/schema.sql and
 * database/seed.sql through SqlDialect (the product's own MySQL -> SQLite code
 * path) and creates a demo admin account. Pass --fresh to rebuild it.
 *
 * This is a development convenience, not part of what a buyer runs.
 */
'use strict'

const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs')

const ROOT = path.resolve(__dirname, '..')
const SITE = path.join(ROOT, 'site')
const PUBLIC = path.join(SITE, 'public')
const PORT = Number(process.env.PORT || 8080)
const FRESH = process.argv.includes('--fresh')
const DEMO_EMAIL = process.env.DEMO_EMAIL || 'office@nuralharam.lk'
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'hajj-office-2026'
const MAX_BODY = 12 * 1024 * 1024

const { PhpNode } = require(path.join(ROOT, 'node_modules', 'php-wasm', 'PhpNode'))
const sqlite = require(path.join(ROOT, 'node_modules', 'php-wasm-sqlite'))
// GD supplies imagewebp(): the product converts every upload to WebP, and the
// demo server has to be able to do it too or the feature only works on a host.
// GD needs zlib for libz.so; without it the extension fails to load.
const zlib = require(path.join(ROOT, 'node_modules', 'php-wasm-zlib'))
const gd = require(path.join(ROOT, 'node_modules', 'php-wasm-gd'))

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
}

let php = null
let out = []
let err = []

/** Copy the product into the wasm filesystem. */
async function mirror() {
  await php.mkdir('/site').catch(() => {})
  await php.mkdir('/storage').catch(() => {})
  await php.mkdir('/storage/sessions').catch(() => {})

  const files = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (['storage', 'node_modules', '.git'].includes(entry.name)) continue
        walk(full)
      } else if (entry.name !== 'config.local.php') {
        files.push(full)
      }
    }
  }
  walk(SITE)

  const made = new Set(['/site', '/storage', '/storage/sessions'])
  for (const file of files) {
    const rel = path.relative(SITE, file).split(path.sep).join('/')
    const dir = path.posix.dirname('/site/' + rel)
    if (dir !== '/' && !made.has(dir)) {
      let acc = ''
      for (const part of dir.split('/').filter(Boolean)) {
        acc += '/' + part
        if (!made.has(acc)) {
          await php.mkdir(acc).catch(() => {})
          made.add(acc)
        }
      }
    }
    await php.writeFile('/site/' + rel, fs.readFileSync(file))
  }

  await php.writeFile(
    '/site/config.local.php',
    `<?php return [
  'driver' => 'sqlite',
  'sqlite' => ['path' => '/storage/demo.sqlite'],
  'session_path' => '/storage/sessions',
  'debug' => true,
  'base_path' => '',
];\n`
  )
}

/** Build the demo database and the first admin account. */
async function seed() {
  const exists = await php.analyzePath('/storage/demo.sqlite').then((a) => a.exists).catch(() => false)
  if (exists && !FRESH) return 'kept'

  // A database from a previous run wins: the office may have edited packages,
  // prices or copy, and those edits must not be thrown away on a restart.
  if (!FRESH && fs.existsSync(DB_FILE)) {
    await php.writeFile('/storage/demo.sqlite', fs.readFileSync(DB_FILE))
    return 'restored'
  }

  const schema = fs.readFileSync(path.join(SITE, 'database/schema.sql'), 'utf8')
  const data = fs.readFileSync(path.join(SITE, 'database/seed.sql'), 'utf8')
  if (exists) await php.unlink('/storage/demo.sqlite').catch(() => {})

  await php.writeFile('/seed-schema.sql', schema)
  await php.writeFile('/seed-data.sql', data)
  // Written line by line: the SQL below contains backticks, which cannot appear
  // inside this file's own template literal.
  const seedPhp = [
    '<?php',
    "require '/site/app/bootstrap.php';",
    '$db = db();',
    "$db->exec(App\\Support\\SqlDialect::toSqlite(file_get_contents('/seed-schema.sql')));",
    "$sql = App\\Support\\SqlDialect::toSqlite(file_get_contents('/seed-data.sql'));",
    "$sql = str_replace('NOW()', \"'\" . date('Y-m-d H:i:s') . \"'\", $sql);",
    '$db->exec($sql);',
    '// One demo login, so the back office can be opened without the installer.',
    "q('INSERT INTO users (email, password_hash, name, role, is_active, created_at) VALUES (?,?,?,?,1,?)',",
    "  ['" + DEMO_EMAIL + "', App\\Data\\Users::hash('" + DEMO_PASSWORD + "'), 'Office Administrator', 'admin', now()]);",
    "q('UPDATE settings SET value = ? WHERE \`key\` = ?', [" + JSON.stringify(DEMO_EMAIL) + ", 'contact_email']);",
    'echo "seeded";'
  ].join('\n')
  await php.writeFile('/seed.php', seedPhp)
  out = []
  await php.run(`<?php require '/seed.php';`)
  const said = out.join('')
  if (!said.includes('seeded')) {
    throw new Error('Seeding failed: ' + (err.join('') || said || 'no output'))
  }
  return 'created'
}

/** Read the request body, form-encoded or multipart. */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/**
 * Turn a request into $_POST/$_FILES.
 *
 * The wasm build has no multipart parser, so uploads are decoded here and the
 * bytes are written into the wasm filesystem the way PHP would have left them in
 * /tmp — $_FILES then points at a real file during the request.
 */
async function parseBody(req, buffer) {
  const type = String(req.headers['content-type'] || '')
  const post = {}
  const files = {}

  if (!buffer.length) return { post, files }

  if (type.startsWith('multipart/form-data')) {
    const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type)
    if (!boundary) return { post, files }
    const delimiter = '--' + (boundary[1] || boundary[2]).trim()
    for (const part of splitMultipart(buffer, delimiter)) {
      const headerEnd = part.indexOf('\r\n\r\n')
      if (headerEnd === -1) continue
      const rawHead = part.slice(0, headerEnd).toString('utf8')
      const content = part.slice(headerEnd + 4, part.length - 2)
      const nameMatch = /name="([^"]*)"/.exec(rawHead)
      if (!nameMatch) continue
      const name = nameMatch[1]
      const fileMatch = /filename="([^"]*)"/.exec(rawHead)
      if (!fileMatch) {
        post[name] = content.toString('utf8')
        continue
      }
      const filename = fileMatch[1]
      if (filename === '') continue
      const typeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(rawHead)
      const safe = `upload-${Object.keys(files).length}-${path.basename(filename).replace(/[^\w.\-]/g, '_')}`
      await php.writeFile('/tmp/' + safe, content)
      files[name] = {
        name: filename,
        type: (typeMatch ? typeMatch[1] : 'application/octet-stream').trim(),
        tmp_name: '/tmp/' + safe,
        error: 0,
        size: content.length,
      }
    }
    return { post, files }
  }

  if (type.startsWith('application/x-www-form-urlencoded')) {
    for (const [key, value] of new URLSearchParams(buffer.toString('utf8'))) post[key] = value
    return { post, files }
  }

  if (type.startsWith('application/json')) {
    try {
      const parsed = JSON.parse(buffer.toString('utf8'))
      if (parsed && typeof parsed === 'object') Object.assign(post, parsed)
    } catch (error) {
      void error
    }
    return { post, files }
  }

  return { post, files }
}

function splitMultipart(buffer, delimiter) {
  const parts = []
  const marker = Buffer.from(delimiter)
  let start = buffer.indexOf(marker)
  if (start === -1) return parts
  start += marker.length
  while (start < buffer.length) {
    const next = buffer.indexOf(marker, start)
    if (next === -1) break
    parts.push(buffer.slice(start, next))
    start = next + marker.length
  }
  return parts
}

const LANDING = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nur Al-Haram — demo server</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
         background: radial-gradient(ellipse at 30% 20%, #f7f1e6, #efe6d6 60%, #e7dcc8);
         font: 16px/1.6 "DM Sans", system-ui, sans-serif; color: #1d2523; }
  main { width: min(560px, 100% - 40px); background: #fffdf8; border: 1px solid #e4d8c3;
         border-radius: 18px; padding: 36px 36px 30px; box-shadow: 0 18px 50px rgba(40,30,10,.14); }
  .eyebrow { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: #9a7b33; margin: 0 0 10px; }
  h1 { font: 600 30px/1.15 Georgia, serif; margin: 0 0 8px; color: #12231e; }
  p { margin: 0 0 20px; color: #4a5551; }
  .links { display: grid; gap: 10px; margin: 0 0 22px; }
  a.card { display: block; text-decoration: none; color: inherit; border: 1px solid #e2d6c1;
           border-radius: 12px; padding: 14px 16px; background: #fff; transition: .15s; }
  a.card:hover { border-color: #b9993f; transform: translateY(-1px); }
  a.card b { display: block; font-size: 15px; color: #12231e; }
  a.card span { font-size: 13px; color: #6b7a75; }
  .cred { font-size: 13px; color: #6b7a75; border-top: 1px dashed #e2d6c1; padding-top: 14px; }
  code { background: #f3ece0; padding: 1px 6px; border-radius: 5px; font-size: 13px; }
</style></head>
<body><main>
  <p class="eyebrow">Demo server · PHP product</p>
  <h1>Nur Al-Haram</h1>
  <p>This is the real PHP site and its back office, running on php-wasm. Nothing
     here is a mock: every page comes out of the same front controller that runs
     on the web server.</p>
  <div class="links">
    <a class="card" href="/admin"><b>Back office →</b><span>Packages, bookings, content, photos, staff</span></a>
    <a class="card" href="/home"><b>Public website →</b><span>The site as a visitor sees it</span></a>
  </div>
  <p class="cred">Sign in with <code>${DEMO_EMAIL}</code> / <code>${DEMO_PASSWORD}</code>.
     Edits are saved to <code>site/storage/demo.sqlite</code>.</p>
</main></body></html>`

/** Serve a file from site/public, or fall through to PHP. */
function serveStatic(pathname) {
  const clean = path.posix.normalize(decodeURIComponent(pathname)).replace(/^\/+/, '')
  if (clean.includes('..')) return null
  const file = path.join(PUBLIC, clean)
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return null
  return { file, type: MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' }
}

/** One request through the real product. */
async function runPhp(req, url, body) {
  const { post, files } = await parseBody(req, body)

  const server = {
    HTTP_HOST: req.headers.host || `127.0.0.1:${PORT}`,
    SERVER_NAME: req.headers.host || '127.0.0.1',
    SERVER_PORT: String(PORT),
    HTTPS: 'off',
    SCRIPT_NAME: '/index.php',
    SCRIPT_FILENAME: path.join(PUBLIC, 'index.php'),
    DOCUMENT_ROOT: PUBLIC,
    REQUEST_METHOD: req.method,
    REQUEST_URI: req.url,
    QUERY_STRING: url.search,
    PATH_INFO: '',
    REDIRECT_STATUS: '1',
    REMOTE_ADDR: req.socket.remoteAddress || '127.0.0.1',
    HTTP_COOKIE: req.headers.cookie || '',
    CONTENT_TYPE: req.headers['content-type'] || '',
    HTTP_ACCEPT: req.headers.accept || '*/*',
    HTTP_USER_AGENT: req.headers['user-agent'] || 'php-dev-server',
    HTTP_X_CSRF_TOKEN: post._token || req.headers['x-csrf-token'] || '',
    HTTP_X_REQUESTED_WITH: req.headers['x-requested-with'] || '',
  }

  // The request is handed over as JSON and decoded in PHP. Writing it into the
  // script as a literal does not work: JSON object syntax ({...}) is not PHP
  // array syntax, and PHP's own escapes differ.
  await php.writeFile(
    '/request.json',
    JSON.stringify({
      server,
      get: Object.fromEntries(url.searchParams),
      post,
      files,
    })
  )

  // One-time definitions cannot be redeclared and the interpreter is shared
  // between requests, so the front controller is required once per process and
  // then invoked through its function. On a web server the same file calls it
  // itself at the bottom (PHP_SAPI !== 'embed').
  const code = `<?php
$nahRequest = json_decode(file_get_contents('/request.json'), true);
$_SERVER = $nahRequest['server'];
$_GET = $nahRequest['get'];
$_POST = $nahRequest['post'];
$_REQUEST = $_GET + $_POST;
$_FILES = $nahRequest['files'];
require_once '/site/public/index.php';
nah_dispatch();
// An embedded PHP never runs the end-of-request shutdown sequence, and that is
// where PHP writes the session file. Without this the next request sees an
// empty session, so nobody could stay logged in.
if (session_status() === PHP_SESSION_ACTIVE) {
    session_write_close();
}
`

  await php.writeFile('/request.php', code)

  // A clean request: refresh() drops the previous status, headers and global
  // state, which is what a web server does between requests. Requires below are
  // `require_once`, so nothing is declared twice after the reset.
  //
  // The cookie is handed to PHP here rather than by $_SERVER['HTTP_COOKIE'],
  // because that is not what PHP reads: a web server parses the Cookie header
  // and puts it in $_COOKIE, and sessions and csrf_token() depend on it.
  const cookie = req.headers.cookie || ''
  await php.refresh()
  out = []
  err = []
  await php.run(
    `<?php
$nahCookie = ${JSON.stringify(cookie)};
if ($nahCookie !== '') {
    foreach (explode(';', $nahCookie) as $pair) {
        $bits = explode('=', trim($pair), 2);
        if (count($bits) === 2 && $bits[0] !== '') {
            $_COOKIE[$bits[0]] = urldecode($bits[1]);
        }
    }
}
require '/request.php';`
  )
  const rendered = out.join('')
  const stderr = err.join('')

  if (process.env.DEBUG_SESSION) {
    out = []
    await php.run(
      `<?php echo json_encode(['sid' => session_id(), 'status' => session_status(), 'cookie' => $_COOKIE['nah_session'] ?? null, 'csrf' => $_SESSION['csrf'] ?? null]);`
    )
    console.log('[session]', out.join(''))
    out = []
  }

  // The run above does not report its own status, so ask for it in a second one
  // in the same request context. The product set neither, so nothing is lost.
  out = []
  await php.run(
    `<?php echo json_encode(['status' => (int)http_response_code(), 'headers' => headers_list()]);`
  )
  let meta = { status: 0, headers: [] }
  try {
    meta = JSON.parse(out.join('') || '{}')
  } catch (error) {
    void error
  }

  return {
    status: meta.status || 200,
    headers: meta.headers || [],
    body: rendered,
    stderr,
  }
}

function send(res, result, method) {
  const headers = {}
  for (const line of result.headers || []) {
    const at = line.indexOf(':')
    if (at === -1) continue
    const name = line.slice(0, at)
    const lower = name.toLowerCase()
    if (lower === 'x-powered-by') continue
    headers[name] = line.slice(at + 1).trim()
  }
  if (!Object.keys(headers).some((h) => h.toLowerCase() === 'content-type') && result.body) {
    headers['Content-Type'] = 'text/html; charset=utf-8'
  }
  headers['X-Dev-Server'] = 'php-wasm'
  res.writeHead(result.status, headers)
  res.end(method === 'HEAD' ? undefined : result.body)
}

/** Local mirror of the demo database, so edits survive a restart. */
const DB_FILE = path.join(SITE, 'storage', 'demo.sqlite')
const UPLOAD_DIR = path.join(PUBLIC, 'uploads')

async function persistDatabase() {
  try {
    const bytes = await php.readFile('/storage/demo.sqlite')
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true })
    fs.writeFileSync(DB_FILE, Buffer.from(bytes))
  } catch (error) {
    void error
  }
}

/** Copy photos uploaded through the back office back to site/public/uploads. */
async function persistUploads() {
  try {
    const entries = await php.readdir('/site/public/uploads')
    fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    for (const name of entries) {
      if (name === '.' || name === '..' || name === '.gitkeep') continue
      const bytes = await php.readFile('/site/public/uploads/' + name).catch(() => null)
      if (bytes) fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(bytes))
    }
  } catch (error) {
    void error
  }
}

async function main() {
  php = new PhpNode({
    version: '8.4',
    sharedLibs: [sqlite, zlib, gd],
    ini: [
      'session.save_path=/storage/sessions',
      'session.use_strict_mode=0',
      'date.timezone=Asia/Colombo',
      'upload_max_filesize=8M',
      'post_max_size=9M',
      'display_errors=1',
      'error_reporting=E_ALL',
    ].join('\n'),
  })
  await php.isReady
  php.addEventListener('output', (e) => out.push(e.detail.join('')))
  php.addEventListener('error', (e) => err.push(e.detail.join('')))

  const t0 = Date.now()
  await mirror()
  const seeded = await seed()
  console.log(
    `[php-dev] ${seeded === 'created' ? 'seeded' : seeded === 'restored' ? 'restored' : 'reused'} the demo database in ${Date.now() - t0} ms`
  )

  // Photos uploaded in an earlier run live next to the database on disk.
  if (fs.existsSync(UPLOAD_DIR)) {
    for (const name of fs.readdirSync(UPLOAD_DIR)) {
      if (name === '.gitkeep') continue
      const file = path.join(UPLOAD_DIR, name)
      if (fs.statSync(file).isFile()) {
        await php.writeFile('/site/public/uploads/' + name, fs.readFileSync(file))
      }
    }
  }

  const server = http.createServer(async (req, res) => {
    const started = Date.now()
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)

    try {
      // Files under public/ are served as Apache would serve them.
      if (req.method === 'GET' || req.method === 'HEAD') {
        const hit = serveStatic(url.pathname)
        if (hit) {
          res.writeHead(200, {
            'Content-Type': hit.type,
            'Cache-Control': 'no-cache',
            'Content-Length': fs.statSync(hit.file).size,
          })
          if (req.method === 'HEAD') return res.end()
          return fs.createReadStream(hit.file).pipe(res)
        }
      }

      // Template edits, without a restart. php.refresh() throws the in-memory
      // instance away — and with it the database — but `mirror()` only copies
      // files, so this keeps every row you edited while you work.
      if (req.method === 'POST' && url.pathname === '/__sync') {
        await mirror()
        res.writeHead(200, { 'Content-Type': 'text/plain' })
        return res.end('synced')
      }

      // The root explains the two halves of this server instead of dropping a
      // developer into the shop window with no sign of the back door.
      if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        return res.end(req.method === 'HEAD' ? undefined : LANDING)
      }

      const body = await readBody(req)
      const result = await runPhp(req, url, body)
      // Every request, because this is the only durable copy: the wasm
      // filesystem is in memory and dies with the process.
      await persistDatabase()
      if (req.method !== 'GET' && req.method !== 'HEAD') await persistUploads()
      if (process.env.DEBUG_UPLOAD && url.pathname.endsWith('/media')) {
        const listed = await php.readdir('/site/public/uploads').catch(() => [])
        console.log('[uploads] wasm:', JSON.stringify(listed), 'disk:', JSON.stringify(fs.readdirSync(UPLOAD_DIR)))
        console.log('[uploads] post keys:', JSON.stringify(Object.keys(await parseBody(req, body).then(r => r.post))))
      }
      send(res, result, req.method)
      const note = result.stderr.trim() ? `  stderr: ${result.stderr.trim().split('\n')[0]}` : ''
      console.log(
        `${req.method} ${result.status} ${url.pathname}${url.search}  ${Date.now() - started}ms${note}`
      )
    } catch (error) {
      console.error('[php-dev]', error && error.message)
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Dev server error: ' + (error && error.message))
    }
  })

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[php-dev] Nur Al-Haram on http://0.0.0.0:${PORT}`)
    console.log(`[php-dev] back office: http://0.0.0.0:${PORT}/admin/login`)
    console.log(`[php-dev] sign in:    ${DEMO_EMAIL} / ${DEMO_PASSWORD}`)
  })
}

main().catch((error) => {
  console.error('[php-dev] fatal:', error && (error.stack || error.message))
  process.exit(1)
})
