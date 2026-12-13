/**
 * Produce site/public/assets/motion.js from src/motion.js.
 *
 * The engine itself is unchanged. The only edit is the module wrapper: the
 * original is an ES module exporting animate() and paintChrome(), which the lit
 * app imports. A server-rendered page cannot import — it just loads a script —
 * so this appends a small bootstrap that runs the same functions when the DOM
 * is ready.
 *
 * Keeping the transform mechanical means the motion behaviour tested in
 * preview/motiontest.mjs stays exactly the behaviour shipped here.
 */
import fs from 'node:fs'

const source = fs.readFileSync('src/motion.js', 'utf8')

// Drop the two `export` keywords; everything else stays byte for byte.
const body = source
  .replace(/^export function paintChrome/m, 'function paintChrome')
  .replace(/^export function animate/m, 'function animate')

const bootstrap = `
/* ------------------------------------------------------------------ boot
 * Server-rendered pages have no client router, so the engine is driven
 * directly. This mirrors what src/main.js does after each render: paint the
 * browser chrome, then animate the current root.
 */
// The departure countdown. src/main.js runs this on an interval after every
// render; a server-rendered page needs the same tick once.
function nahTickCountdown() {
  const clock = document.querySelector('[data-countdown]')
  if (!clock) return
  const target = Number(clock.dataset.countdown)
  const parts = () => {
    const seconds = Math.max(0, Math.floor((target - Date.now()) / 1000))
    return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60]
      .map(unit => String(unit).padStart(2, '0'))
  }
  const paint = () => {
    const next = parts()
    clock.querySelectorAll('b').forEach((b, i) => { if (b.textContent !== next[i]) b.textContent = next[i] })
  }
  paint()
  setInterval(paint, 1000)
}

function nahBootMotion() {
  // The root must be an ancestor of the scroll stage: animate() looks for the
  // scroller INSIDE the root it is given. src/main.js passes #main; do the same
  // rather than passing the scroller element itself.
  const root = document.querySelector('#main') || document.body
  paintChrome()
  animate(root, { fresh: true })
  nahTickCountdown()
  document.documentElement.classList.add('motion-ready')
  // The engines expose no teardown; re-running on a full page load is enough.
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', nahBootMotion)
} else {
  nahBootMotion()
}
`

fs.mkdirSync('site/public/assets', { recursive: true })
fs.writeFileSync('site/public/assets/motion.js', body + bootstrap)
console.log('wrote site/public/assets/motion.js', (body + bootstrap).length, 'bytes')
