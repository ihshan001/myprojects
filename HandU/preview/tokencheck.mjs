// Guard the "one brand file" rule. Run with: node preview/tokencheck.mjs
//
//   1. every var() a stylesheet uses must be defined somewhere;
//   2. no page stylesheet may contain a colour, a radius, a shadow or a
//      motion literal — those live in theme.css only.
//
// theme.css is where the brand is declared, so it is allowed the raw values.
// Every other file has to ask for a role.
import { readFileSync, readdirSync } from 'node:fs'

const dir = new URL('../src/styles/', import.meta.url)
const files = readdirSync(dir).filter(f => f.endsWith('.css'))
const read = f => readFileSync(new URL(f, dir), 'utf8')
const text = files.map(f => read(f)).join('\n')

/* ---- 1. token wiring ---------------------------------------------------- */
const defined = new Set([...text.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map(m => m[1]))
const used = new Set([...text.matchAll(/var\((--[a-z0-9-]+)/g)].map(m => m[1]))
// Tailwind and the app set some at runtime; those are fine.
const runtime = new Set(['--u', '--safe-top', '--safe-bottom', '--gutter', '--frame-width', '--frame-height',
  '--frame-radius', '--mark', '--h-pad', '--reveal-delay', '--d-head', '--d-max', '--d-nav-gap', '--d-pad',
  '--button-radius', '--button-height', '--button-font', '--button-weight', '--button-gap', '--button-padding',
  '--tw-shadow', '--tw-ring-offset-shadow', '--tw-ring-shadow'])
const missing = [...used].filter(t => !defined.has(t) && !runtime.has(t) && !t.startsWith('--tw-')).sort()

/* ---- 2. design literals outside the theme ------------------------------- */
// Each rule pulls out a declaration value; `ok` decides whether that value is
// allowed to stay. Anything with a raw number, colour or curve is not.
const clean = value => value.replace(/var\([^()]*\)/g, 'VAR').replace(/calc\((?:[^()]|\([^()]*\))*\)/g, 'CALC')
const rules = [
  { name: 'colour', find: /(?<![\w-])(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/gi,
    ok: (line, hit) => /mask-image/.test(line) && /^(#000(000)?|#fff(fff)?)$/i.test(hit) },
  { name: 'radius', find: /border-radius:\s*([^;]+)/gi,
    ok: (line, value) => !/\d/.test(clean(value)) || /^(0|50%)$/.test(value.trim()) },
  { name: 'shadow', find: /(?:box|text)-shadow:\s*([^;]+)/gi,
    ok: (line, value) => /^(?:var\(--shadow|var\(--text-shadow|none)/.test(value.trim()) },
  { name: 'motion', find: /(?:^|[;{\s])((?:transition|animation)(?:-[a-z]+)?:\s*[^;]+)/g,
    ok: (line, value) => !/(?<![-\w.])\d*\.?\d+m?s\b/.test(clean(value)) },
]

const offences = []
for (const file of files) {
  if (file === 'theme.css') continue
  read(file).split('\n').forEach((line, i) => {
    const code = line.replace(/\/\*.*?\*\//g, '')
    if (!code.trim() || code.trim().startsWith('*')) return
    for (const rule of rules) {
      for (const m of code.matchAll(rule.find)) {
        const value = m[1] ?? m[0]
        if (rule.ok(code, value)) continue
        offences.push(`${file}:${i + 1} ${rule.name} ${value.trim().slice(0, 64)}`)
      }
    }
  })
}

if (missing.length) console.log('UNDEFINED:', missing.join(' '))
if (offences.length) console.log('LITERALS OUTSIDE theme.css:\n  ' + offences.join('\n  '))
if (missing.length || offences.length) process.exit(1)
console.log(`tokens ok: ${defined.size} defined, ${used.size} referenced, no design literals outside theme.css`)
