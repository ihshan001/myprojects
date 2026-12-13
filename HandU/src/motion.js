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
    node.style.setProperty('--reveal-delay', `${Math.min(i, 3) * 70}ms`)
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
  // Desktop site pages scroll with the window, so they reveal on their own pass.
  if (root.querySelector('.d-landing, .d-page')) { animatePage(root); return }
  const scroll = root.querySelector('.screen-scroll')
  if (onScroll) { scrollRoot?.removeEventListener('scroll', onScroll); onScroll = null }
  root.querySelectorAll('.splash-image').forEach(image => image.animate?.(
    [{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
    { duration: 11000, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
  ))
  if (!scroll) return
  if (reduce()) { root.querySelectorAll('.reveal, .reveal-group').forEach(node => node.classList.add('is-in')); return }
  // Groups stagger their children once the group itself is in view.
  root.querySelectorAll('.benefits, .steps, .stats, .h-section, .h-reviews, .h-finale, .h-footer')
    .forEach(group => group.classList.add('reveal'))
  scrollRoot = scroll
  if (fresh) {
    root.querySelectorAll('.is-in').forEach(node => node.classList.remove('is-in'))
  }
  checkpoint(root, scroll)
  watchNav(root, scroll)
  onScroll = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => checkpoint(root, scroll))
  }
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
