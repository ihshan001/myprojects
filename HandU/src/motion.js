// The mobile browser bar is part of the look, so it is painted from a role too
// rather than from a hard-coded colour in index.html.
let watchingBrand = false
export function paintChrome() {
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

// Elements reveal when they rise into the visible part of the stage. The check
// uses geometry from the scrolling frame, because list content outside the frame
// is still "intersecting" a detached observer root.
const hidden = root => [...root.querySelectorAll('.reveal:not(.is-in), .reveal-group:not(.is-in)')]

function checkpoint(root, scroll) {
  const height = scroll.clientHeight
  const top = scroll.getBoundingClientRect().top
  for (const node of hidden(root)) {
    // Tall groups reveal as soon as their top edge shows, so a section never
    // looks empty while you scroll; single blocks wait until they are properly in.
    const limit = node.classList.contains('reveal-group') ? height : height * 0.94
    if (node.getBoundingClientRect().top - top < limit) node.classList.add('is-in')
  }
}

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
    revealStagger: Number.parseFloat(read('--motion-reveal-stagger-ms')) || 70,
  }
}

// Scroll choreography for the phone home: blocks lift in as they arrive and
// ease back out as they leave, so the page fades rather than jumps. The travel
// is deliberately small — enough to read as motion, never enough to distract.
const fade = (duration, easing) => `opacity ${duration} ${easing}, transform ${duration} ${easing}`
function armRise(root, scroll) {
  const nodes = [...root.querySelectorAll('[data-rise]')]
  if (!nodes.length) return () => {}
  const riseIn = fade(tokens.reveal, tokens.settle)
  const riseOut = fade(tokens.slow, tokens.out)
  if (reduce()) { nodes.forEach(node => node.classList.add('is-risen')); return () => {} }
  // Neighbours arrive as a short wave rather than a single slab.
  const wait = node => `${(nodes.indexOf(node) % 4) * tokens.stagger}ms`
  const tick = () => {
    const stage = scroll.getBoundingClientRect()
    for (const node of nodes) {
      const box = node.getBoundingClientRect()
      const showing = node.classList.contains('is-risen')
      const reached = box.top < stage.bottom - 24 && box.bottom > stage.top + 36
      // Fully past either edge, so it fades away and replays when scrolled back.
      const passed = box.bottom < stage.top - 80 || box.top > stage.bottom + 80
      if (reached && !showing) {
        node.style.transition = riseIn
        node.style.transitionDelay = wait(node)
        node.classList.add('is-risen')
      } else if (passed && showing) {
        node.style.transition = riseOut
        node.style.transitionDelay = '0ms'
        node.classList.remove('is-risen')
      }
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

  // 3. The hero photograph breathes: it settles from a slight zoom while the
  //    page is at the top, and drifts on a slow loop after that.
  const heroImg = root.querySelector('.h-hero > img')
  if (heroImg) {
    heroImg.animate?.(
      [{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      { duration: tokens.heroMs, easing: tokens.hero, fill: 'backwards' },
    )
  }
  return () => jobs.forEach(job => job())
}

// The bottom booking dock appears once the hero has scrolled away and retreats
// when you come back to the top, so it never covers the first impression.
function watchDock(root, scroll) {
  const dock = root.querySelector('[data-dock]')
  const hero = root.querySelector('.h-hero')
  if (!dock || !hero) return
  const update = () => {
    const stage = scroll.getBoundingClientRect()
    dock.classList.toggle('is-up', hero.getBoundingClientRect().bottom < stage.top + 40)
  }
  update()
  return update
}

// Runs after every render: revives the splash, arms the landing blocks and links
// the on-page navigation to the section in view.
// Desktop pages scroll with the window, so they get their own reveal pass.
let pageObserver
function animatePage(root) {
  pageObserver?.disconnect()
  const nodes = [...root.querySelectorAll('.d-section, .d-next, .d-how-inner, .d-cta-inner, .d-guide-art, .d-page-inner > *, .d-listing-head, .d-listing-body, .d-table, .d-detail, .d-detail-tabs, .d-book-wrap')]
  if (reduce()) { nodes.forEach(node => node.classList.add('d-reveal', 'is-in')); return }
  nodes.forEach((node, i) => {
    node.classList.add('d-reveal')
    node.style.setProperty('--reveal-delay', `${Math.min(i, 3) * tokens.revealStagger}ms`)
  })
  pageObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('is-in')
      pageObserver.unobserve(entry.target)
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 })
  nodes.forEach(node => pageObserver.observe(node))
}

export function animate(root, { fresh = false } = {}) {
  if (!root) return
  // Pick up the theme's motion tokens before anything animates, so a retimed
  // theme takes effect on the next render without a reload.
  readTokens()
  // Desktop site pages scroll with the window, so they reveal on their own pass.
  if (root.querySelector('.d-landing, .d-page')) { animatePage(root); return }
  const scroll = root.querySelector('.screen-scroll')
  if (onScroll) { scrollRoot?.removeEventListener('scroll', onScroll); onScroll = null }
  root.querySelectorAll('.splash-image').forEach(image => image.animate?.(
    [{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
    { duration: tokens.splashMs, easing: tokens.loop, fill: 'backwards' },
  ))
  if (!scroll) return
  if (reduce()) { root.querySelectorAll('.reveal, .reveal-group').forEach(node => node.classList.add('is-in')); return }
  // Groups stagger their children once the group itself is in view.
  root.querySelectorAll('.benefits, .steps, .stats').forEach(group => group.classList.add('reveal'))
  scrollRoot = scroll
  if (fresh) {
    root.querySelectorAll('.is-in').forEach(node => node.classList.remove('is-in'))
  }
  checkpoint(root, scroll)
  watchNav(root, scroll)
  const rise = armRise(root, scroll)
  const dock = watchDock(root, scroll)
  const kit = motionKit(root, scroll)
  onScroll = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => { checkpoint(root, scroll); rise(); dock?.(); kit() })
  }
  rise(); kit()
  scroll.addEventListener('scroll', onScroll, { passive: true })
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
