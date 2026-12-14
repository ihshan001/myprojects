// The mobile browser bar is part of the look, so it is painted from a role too
// rather than from a hard-coded colour in index.html.
let watchingBrand = false
function paintChrome() {
  const meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) return
  const paint = () => {
    const dark = getComputedStyle(document.documentElement).getPropertyValue('--surface-dark').trim()
    if (dark) meta.setAttribute('content', dark)
  }
  paint()
  // A brand swap at runtime is just the attribute, so follow it.
  if (!watchingBrand) {
    watchingBrand = true
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-brand'] })
  }
}

// Motion is opt-in: browsers that ask for reduced motion get static screens.
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let scrollRoot
let onScroll
let frame

// Curves and timings come from the theme file like every colour does. The Web
// Animations API wants numbers, not var(), so the tokens are read once per
// render and used as plain values — reading them inside a rAF loop would force
// a style recalculation on every frame.
let tokens = {}
const readTokens = () => {
  const style = getComputedStyle(document.documentElement)
  const read = name => style.getPropertyValue(name).trim()
  tokens = {
    reveal: read('--dur-reveal') || '.75s',
    settle: read('--ease-settle') || 'ease-in-out',
    slow: read('--dur-slow') || '.6s',
    out: read('--ease-out') || 'ease',
    hero: read('--ease-hero') || 'ease',
    loop: read('--ease-loop') || 'ease',
    counter: Number.parseFloat(read('--motion-counter-ms')) || 1100,
    heroMs: Number.parseFloat(read('--motion-hero-ms')) || 1400,
    splashMs: Number.parseFloat(read('--motion-splash-ms')) || 11000,
    stagger: Number.parseFloat(read('--motion-stagger-ms')) || 55,
    revealStagger: Number.parseFloat(read('--reveal-stagger')) || 110,
    drift: Number.parseFloat(read('--drift-amount')) || 34,
  }
}

// An entrance animation is a decoration, never a precondition. The splash fades
// its logo, headline and button in, and the button is the only way into the site,
// so a stalled entrance must never strand the reader on a photograph. This waits
// for the entrance to play normally, then checks that the timeline actually
// advanced: a paused animation, a background tab or a starved compositor leaves
// it sitting at its opening frame, and only then is it finished on the spot. The
// healthy path is untouched, so the fade still plays for everyone else.
const entranceSelector = '.splash .brand-night, .splash-copy, .splash-open, .splash .ornament'
const STALL_GRACE_MS = 260
function settleScreen(root) {
  if (!root.querySelector('.splash')) return
  const check = () => {
    for (const node of root.querySelectorAll(entranceSelector)) {
      // A node whose entrance never started still paints its opaque resting
      // state, so only genuinely running-but-frozen animations need help.
      for (const animation of node.getAnimations?.() ?? []) {
        const stalled = animation.playState === 'paused'
          || (animation.playState === 'running' && !(animation.currentTime > 0))
        if (!stalled) continue
        try { animation.finish() } catch { /* already settled */ }
      }
    }
  }
  setTimeout(check, STALL_GRACE_MS)
  // A tab that was hidden while the splash opened is the common way to strand
  // it; catching the wake-up covers the case the timer could not.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check() }, { once: true })
}

// ---- the shared reveal engine -------------------------------------------
// One vocabulary for the whole site: any element marked [data-reveal], or a
// .d-reveal block on the desktop page, settles when it enters the viewport and
// withdraws again when it leaves, so scrolling back replays it. The transitions
// themselves live in system.css and read their distance, duration, curve and
// stagger from the theme, so retuning the site means editing tokens, not code.
//
// `observe` takes a scroller (the phone stage) or null (the desktop, which
// scrolls the window), so both layouts share this one implementation.
// Which blocks move is a design decision, so it lives in the theme with the
// colours and the distances: theme.css names the roles in --reveal-roles and
// --reveal-groups, and this file reads that same list. One source of truth means
// CSS and JS can never drift apart about what is animated.
const themeList = name => (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '')
const roleList = () => themeList('--reveal-roles') || '.h-section'
const groupList = () => `${themeList('--reveal-groups') || ''}, [data-reveal-group], .reveal-group`
const markedSelector = '[data-reveal], .d-reveal, .reveal'
// Read on demand: a brand swap can change the catalogue at runtime, and the
// selector must follow the theme rather than the value it had at load time.
const revealSelectorNow = () => `${markedSelector}, :is(${roleList()})`

function revealBlock(node, delay) {
  node.style.setProperty('--reveal-delay', `${delay}ms`)
  node.classList.remove('is-out')
  node.classList.add('is-in')
}
function withdrawBlock(node) {
  node.classList.remove('is-in')
  node.classList.add('is-out')
  node.style.setProperty('--reveal-delay', '0ms')
}

// The desktop markup names its blocks by role rather than tagging each one, so
// the engine derives the same reveal targets from those roles. This keeps the
// desktop on the identical choreography without touching every section.
const deskBlocks = '.d-section, .d-next, .d-how-inner, .d-cta-inner, .d-guide-art, .d-page-inner > *, .d-listing-head, .d-listing-body, .d-table, .d-detail, .d-detail-tabs, .d-book-wrap, .d-hero-copy > *'

function armReveal(root, scroll, desk = false) {
  if (desk) {
    root.querySelectorAll(deskBlocks).forEach(node => node.classList.add('d-reveal'))
  }
  // Blocks recognised by role behave exactly like hand-marked ones; tagging them
  // keeps a single class contract for the rest of the engine and lets a page
  // override any individual block by removing the role from the theme.
  const nodes = [...root.querySelectorAll(markedSelector)]
  for (const node of root.querySelectorAll(`:is(${roleList()})`)) {
    if (node.closest('[data-reveal], .reveal, .d-reveal')) continue
    node.classList.add('reveal')
    nodes.push(node)
  }
  // A group's children arrive one after another. Only the group *itself* is
  // kept out of the reveal list — filtering out everything it contains would
  // silently drop a whole page's blocks from the engine, so its children stay
  // in and inherit their delay from the group.
  for (const group of root.querySelectorAll(groupList())) group.classList.add('reveal-group')
  // The classes above are added in the same frame the first tick runs, so the
  // browser would otherwise never paint the hidden resting state and every
  // block would jump straight to visible. Reading a layout property here forces
  // one style pass, which is what makes the fade actually animate.
  if (nodes.length) void root.offsetHeight
  // A group is a container, not a target: its children carry the choreography.
  // But it may also appear in the role catalogue, and then it would otherwise be
  // left holding a hidden resting state forever — so a group is always settled,
  // whether or not it was named as a block.
  for (const node of nodes) {
    if (node.classList.contains('reveal-group')) node.classList.add('is-in')
  }
  const targets = nodes.filter(node => !node.classList.contains('reveal-group'))
  if (!targets.length) return () => {}

  // A marked group reveals its own children one after another; anything else
  // is measured on its own.
  const delayFor = node => {
    const group = node.parentElement?.closest('[data-reveal-group], .reveal-group')
    if (!group) return 0
    const kids = [...group.children].filter(kid => kid.matches(revealSelectorNow()) || kid.classList.contains('reveal'))
    return Math.min(kids.indexOf(node), 4) * tokens.revealStagger
  }

  // Blocks already on screen when the page opens (the hero, the ticket) should
  // not wait for a scroll event that may never come.
  const tick = () => {
    const stage = scroll.getBoundingClientRect()
    const limit = stage.height * .94
    for (const node of targets) {
      const box = node.getBoundingClientRect()
      const showing = node.classList.contains('is-in')
      // Arriving is the primary rule, and it carries the stagger delay, so a
      // block always fades in rather than appearing. The safety net below must
      // not pre-empt it with a zero delay, or the reveal would look like a pop.
      const arrived = box.top - stage.top < limit && box.bottom > stage.top + 24
      // Fully clear of the stage in either direction, so it can replay later.
      const gone = box.bottom < stage.top - 40 || box.top > stage.bottom + 40
      if (arrived && !showing) revealBlock(node, delayFor(node))
      else if (gone && showing) withdrawBlock(node)
    }
    // Safety net: anything sitting inside the stage is made visible no matter
    // what the measurement says. A resize, a lazy font or a late image can move
    // a block between two scroll events, and a reader must never be shown an
    // empty section because an event was missed. It runs second, so it only
    // ever catches blocks the arrival rule did not already pick up.
    for (const node of targets) {
      if (node.classList.contains('is-in')) continue
      const box = node.getBoundingClientRect()
      if (box.top < stage.bottom - 80 && box.bottom > stage.top + 80) revealBlock(node, delayFor(node))
    }
  }
  return tick
}

// Choreography beyond the block reveal: counters that tick up, rails that drift
// as they scroll, and a photograph that settles while you read the headline.
// Everything here is skipped when the reader asks for reduced motion.
function motionKit(root, scroll) {
  const jobs = []
  if (reduce()) return () => {}

  // 1. Numbers count up the first time they arrive.
  const counters = [...root.querySelectorAll('[data-count]')]
  const countUp = node => {
    const target = Number(node.dataset.count)
    const format = node.dataset.countFormat || 'plain'
    const start = performance.now()
    const write = value => {
      node.textContent = format === 'money'
        ? `LKR ${Math.round(value).toLocaleString('en-US')}`
        : Math.round(value).toLocaleString('en-US')
    }
    const step = now => {
      const t = Math.min(1, (now - start) / tokens.counter)
      write(target * (1 - Math.pow(1 - t, 3)))
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  if (counters.length) {
    const seen = new WeakSet()
    jobs.push(() => {
      const stage = scroll.getBoundingClientRect()
      for (const node of counters) {
        if (seen.has(node)) continue
        const box = node.getBoundingClientRect()
        if (box.top > stage.bottom - 60) continue
        seen.add(node); countUp(node)
      }
    })
  }

  // 2. Horizontal rails drift slightly against the scroll, which makes the
  //    cards feel laid on the page rather than pasted to it.
  const drifters = [...root.querySelectorAll('[data-drift]')]
  const drift = () => {
    const stage = scroll.getBoundingClientRect()
    for (const rail of drifters) {
      const kids = [...rail.children]
      const box = rail.getBoundingClientRect()
      const progress = 1 - Math.min(1, Math.max(0, (box.top - stage.top) / stage.height))
      kids.forEach((kid, i) => {
        // The rail settles to zero the moment it is fully in view, so a still
        // screenshot always shows the resting layout.
        const settled = progress > .85 ? 0 : Math.abs(i - kids.length / 2) * (1 - progress) * 9
        kid.style.transform = `translate3d(0, ${settled.toFixed(1)}px, 0)`
      })
    }
  }
  if (drifters.length) jobs.push(drift)

  // 3. The hero photograph settles from a slight zoom as the page opens.
  const heroImg = root.querySelector('.h-hero > img')
  if (heroImg) {
    heroImg.animate?.(
      [{ transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { duration: tokens.heroMs, easing: tokens.hero, fill: 'backwards' },
    )
  }

  // 4. Depth: the opening statement drifts against the scroll while the picture
  //    stays put, so the hero reads as layered rather than flat. The travel is a
  //    fraction of the block reveal, and it is capped so a long scroll never
  //    drags the copy out of its own hero.
  const heroCopy = root.querySelector('[data-hero-copy]')
  const hero = root.querySelector('.h-hero')
  if (heroCopy && hero) {
    const driftAmount = parseFloat(tokens.drift) || 34
    jobs.push(() => {
      const box = hero.getBoundingClientRect()
      const stage = scroll.getBoundingClientRect()
      if (box.bottom < stage.top || box.top > stage.bottom) return
      // 0 at the top of the hero, 1 once it has scrolled fully past.
      const progress = Math.min(1, Math.max(0, (stage.top - box.top) / (box.height || 1)))
      heroCopy.style.transform = `translate3d(0, ${(progress * driftAmount).toFixed(1)}px, 0)`
      heroCopy.style.opacity = String(Math.max(0, 1 - progress * 1.15))
    })
  }
  return () => jobs.forEach(job => job())
}

/* The top bar leaves when the reader is going down the page and returns the
   moment they scroll up: reading is downward, looking for a way around is
   upward. It never hides in the first few pixels, so a small overscroll at the
   top cannot make it flicker, and a short downward nudge is ignored so a thumb
   resting on the screen cannot hide it by accident.

   Reduced motion keeps the same behaviour — the bar still needs to get out of
   the way — but the CSS gives it no transition, so it moves instantly. */
function watchTopBar(root, scroll) {
  const bar = root.querySelector('.h-top')
  if (!bar) return () => {}
  let last = scroll.scrollTop
  let acc = 0
  const update = () => {
    const top = scroll.scrollTop
    const delta = top - last
    last = top
    // Near the top the bar is always there; it is how you leave the page.
    if (top < 40) { bar.classList.remove('is-hidden', 'is-stuck'); acc = 0; return }
    bar.classList.toggle('is-stuck', true)
    // Accumulate small movements so a resting thumb does not toggle the bar.
    acc = delta > 0 ? Math.max(acc, 0) + delta : Math.min(acc, 0) + delta
    if (acc > 12) { bar.classList.add('is-hidden'); acc = 0 }
    else if (acc < -12) { bar.classList.remove('is-hidden'); acc = 0 }
  }
  update()
  return update
}

// The bottom booking dock appears once the hero has scrolled away and retreats
// when you come back to the top, so it never covers the first impression.
function watchDock(root, scroll) {
  const dock = root.querySelector('[data-dock]')
  const hero = root.querySelector('.h-hero')
  // No dock on this page is normal, not a reason to skip the rest of the engine.
  if (!dock || !hero) return () => {}
  const update = () => {
    const stage = scroll.getBoundingClientRect()
    dock.classList.toggle('is-up', hero.getBoundingClientRect().bottom < stage.top + 40)
  }
  update()
  return update
}

// The desktop page scrolls with the window, so it hands the same engine a
// viewport-like scroller. One reveal language, two scrollers.
const windowStage = () => ({
  getBoundingClientRect: () => ({
    top: 0, bottom: innerHeight, height: innerHeight, left: 0, right: innerWidth,
  }),
  addEventListener: (type, fn, opts) => window.addEventListener(type, fn, opts),
  removeEventListener: (type, fn) => window.removeEventListener(type, fn),
})

function animate(root, { fresh = false } = {}) {
  if (!root) return
  // Pick up the theme's motion tokens before anything animates, so a retimed
  // theme takes effect on the next render without a reload.
  readTokens()
  // The desktop site scrolls the window; phone screens scroll their own stage.
  const desk = !!root.querySelector('.d-landing, .d-page')
  const scroll = desk ? windowStage() : root.querySelector('.screen-scroll')
  if (onScroll) { scrollRoot?.removeEventListener('scroll', onScroll); onScroll = null }
  root.querySelectorAll('.splash-image').forEach(image => image.animate?.(
    [{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
    { duration: tokens.splashMs, easing: tokens.loop, fill: 'backwards' },
  ))
  if (!scroll) {
    // No scroll stage (the splash): there is nothing to arm, but the current
    // screen's elements must still be settled. Never return before that is
    // guaranteed — a bare `return` here is what leaves an entrance animation
    // holding its first frame, and the way forward hidden inside it.
    settleScreen(root)
    return
  }
  // Reduced motion still gets the fade, just without the travel: system.css
  // shortens the transition and shrinks the distance under the same media query,
  // so the reveals are armed here exactly as they are for everyone else.
  // Groups stagger their children once the group itself is in view.
  root.querySelectorAll('.benefits, .steps, .stats').forEach(group => group.classList.add('reveal'))
  scrollRoot = scroll
  if (fresh) {
    root.querySelectorAll('.is-in').forEach(node => node.classList.remove('is-in'))
  }
  if (!desk) watchNav(root, scroll)
  const reveal = armReveal(root, scroll, desk)
  const dock = desk ? null : watchDock(root, scroll)
  const topBar = desk ? null : watchTopBar(root, scroll)
  const kit = motionKit(root, scroll)
  onScroll = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      if (!desk) { dock?.(); topBar?.() }
      reveal(); kit()
    })
  }
  reveal(); kit()
  scroll.addEventListener('scroll', onScroll, { passive: true })
  // A late font, a decoded image or a resize can shift a block without any
  // scroll happening; re-measure on those too so nothing waits for an event
  // that never comes.
  addEventListener('resize', onScroll, { passive: true })
  if (document.fonts?.ready) document.fonts.ready.then(onScroll)
}

// Marks the on-page chip that matches the section passing the middle of the stage.
function watchNav(root, scroll) {
  const nav = root.querySelector('.section-nav')
  if (!nav) return
  const chips = [...nav.querySelectorAll('a[href^="#"]')]
  const targets = chips.map(chip => root.querySelector(chip.getAttribute('href'))).filter(Boolean)
  const mark = () => {
    const line = scroll.scrollTop + scroll.getBoundingClientRect().top + scroll.clientHeight * 0.42
    let current = targets[0]
    for (const target of targets) if (target.getBoundingClientRect().top + scroll.scrollTop <= line) current = target
    chips.forEach(chip => {
      if (chip.getAttribute('href') === `#${current?.id}`) chip.setAttribute('aria-current', 'true')
      else chip.removeAttribute('aria-current')
    })
  }
  nav.addEventListener('click', event => {
    const chosen = event.target.closest('a[href^="#"]')
    if (chosen) chips.forEach(item => item.toggleAttribute('aria-current', item === chosen))
  })
  scroll.addEventListener('scroll', mark, { passive: true })
  mark()
}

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
