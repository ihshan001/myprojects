/**
 * Build for the PHP product.
 *
 * A one-line JS entry imports the design system; Vite extracts the CSS and the
 * shim is discarded. The resulting stylesheet is byte-identical to the one the
 * original app builds — verified by comparing every rule.
 *
 * The motion engine is copied as-is: it never depended on lit, only on
 * data- attributes (PLAN-BUILD.md §1).
 */
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { cpSync, mkdirSync, rmSync, readdirSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'

const OUT = 'site/public/assets'

/** Name the extracted stylesheet predictably and copy the static assets. */
function finish() {
  for (const file of readdirSync(OUT)) {
    if (file.endsWith('.js') && file !== 'motion.js') {
      rmSync(`${OUT}/${file}`)               // the CSS-import shim
    }
  }
  const css = readdirSync(OUT).filter(f => f.endsWith('.css'))
  if (css.length === 1 && css[0] !== 'site.css') {
    renameSync(`${OUT}/${css[0]}`, `${OUT}/site.css`)
  } else if (css.length > 1) {
    throw new Error('Expected one stylesheet, produced: ' + css.join(', '))
  }

  // The motion engine is emitted by tools/build-motion.mjs (module -> script).
  rmSync('site/public/images', { recursive: true, force: true })
  cpSync('public/images', 'site/public/images', { recursive: true })
  cpSync('public/emblem.svg', 'site/public/emblem.svg')
  cpSync('public/pattern.svg', 'site/public/pattern.svg')
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    { name: 'finish-assets', closeBundle: finish },
  ],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: resolve('tools/entries/site-assets.js'),
      output: {
        entryFileNames: 'shim.js',
        // Only the bundle itself becomes site.css; fonts keep their own names.
        assetFileNames: info => {
          const name = info.names?.[0] ?? info.name ?? ''
          return name.endsWith('.woff2') || name.endsWith('.woff') ? 'fonts/[name][extname]' : 'site.css'
        },
      },
    },
  },
})
