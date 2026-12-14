# Themes

All design decisions for this site live in **`src/styles/theme.css`**. No other file
contains a colour, a typeface, a radius, a shadow, a duration or a motion curve — that
rule is enforced by `preview/tokencheck.mjs`.

```
src/styles/theme.css     ← the only place a design is described
        │
        ├── src/styles/system.css   component classes (buttons, badges, inputs…)
        ├── src/styles/layout.css   the phone stage and screen chrome
        ├── src/styles/home.css     phone home
        ├── src/styles/packages.css booking.css info.css   other phone pages
        ├── src/styles/site.css     the desktop site
        └── src/motion.js           counts, reveals, drift (reads tokens at runtime)
```

### What moves is a design decision too

The motion system does not depend on pages remembering to tag anything. `theme.css`
names the roles that take part:

```css
--reveal-roles:  .h-section, .package-card, .departure-row, .contact-row, ... ;
--reveal-groups: .package-list, .departures, .contact-panel, .form-stack, ... ;
--reveal-distance-reduced: 6px;
```

`src/motion.js` reads that list at runtime and gives each matching block the same
`.reveal` treatment a hand-marked `[data-reveal]` gets. A new screen therefore
inherits the choreography by using the shared classes — and a block can be taken
out of the motion by removing its role here, with no page edit.

Notes worth keeping:

- A CSS selector cannot be built from a custom property, so `:is(var(--reveal-roles))`
  does **not** work. The token is read in JavaScript and turned into classes.
- A group is a container, never a target. If a group also appears in
  `--reveal-roles` it is settled immediately, otherwise it would sit at `opacity: 0`
  forever (this happened to the FAQ and privacy accordions).
- Blocks compete for the `transition` property. Any component rule that declares a
  bare `transition` (hover effects, for instance) must also list `opacity` and
  `transform` with the reveal tokens, or the reveal snaps instead of fading.
- The same applies to entrance animations: a `fade-up` on mount means a block has
  already "arrived" before you scroll to it, and the reveal has nothing to animate.
- Reduced motion keeps the fade and reduces the travel (6px, 0.32s). Tailwind's
  base reset forces `transition: none !important`, so the reveal rules restore
  their transition with `!important` inside that media query.

Guard: `npm run check:coverage` walks every route in both motion modes and fails if
a route has no motion, if a block pops instead of fading, or if any block is left
hidden once it is fully on screen.

## How the file is built

| Layer | What it holds | Who reads it |
| --- | --- | --- |
| **BRAND** | ~30 decisions: five neutrals, four accent steps, the reassurance green, the night palette, the glass/scrim used over photographs, two information colours, then type, shape, depth and motion. | the layers below |
| **RAMP** | Eight families of tints and shades (`--sand-*`, `--accent-*`, `--slate-*`, `--azure-*`, `--green-*`, `--pine-*`, `--night-*`, `--red-*`), each mixed in `oklab` from two brand anchors so every step keeps the brand's hue. | roles |
| **ROLES** | The vocabulary components actually speak: `--ink`, `--surface`, `--accent`, `--line`, `--pine`, `--on-dark`, `--hero-wash`, `--surface-cream`… | components |
| **FILM** | Every transparent layer — photo scrims, hero veils, glass bars, shadow tints — as a brand colour mixed with `transparent`. | components |
| **SHAPE / DEPTH / MOTION** | Radius roles, named shadows, easing curves, durations, and the plain-number `--motion-*-ms` timings that `src/motion.js` reads. | components + script |

A page never reads a brand value or a ramp step directly, only a role. That is what makes
a swap safe: change the values at the top and every role downstream re-derives.

## Rebranding

**One client, warm gold** (the shipped theme) — edit the BRAND block at the top of
`theme.css`:

```css
--brand-paper: #ffffff;
--brand-accent: #bc841a;
--brand-accent-light: #fff8e6;
--brand-ink: #16222e;
/* … */
```

**Several clients, one build** — a brand is one block of values. Append a block and give
it a name:

```css
[data-brand='client-name'] {
  --brand-accent: #0c6b4f;
  --brand-accent-light: #f0fbf5;
  /* only the decisions that differ */
}
```

then put the attribute on the root element (`<html data-brand="client-name">`), or set it
at runtime:

```js
document.documentElement.dataset.brand = 'client-name'
```

The `[data-brand='emerald']` block at the bottom of the file is a working example. It
changes the identity of every phone screen and the desktop site with no other edit —
`preview/brandshot.mjs` captures the proof.

Because the ramp and the roles are declared once on `:root`, a brand block only has to
supply the values that differ. Anything it omits keeps its default.

## What a brand controls

| Group | Tokens | Example effect |
| --- | --- | --- |
| Neutrals | `--brand-paper`, `--brand-ivory`, `--brand-sand`, `--brand-ink`, `--brand-charcoal` | page canvas, body text, hairlines |
| Accent | `--brand-accent-light`, `--brand-accent`, `--brand-accent-deep`, `--brand-accent-shadow` | buttons, eyebrows, the metal button fill, focus rings, the ornament motif |
| Reassurance | `--brand-green-light`, `--brand-green`, `--brand-green-bright` | trust marks, inclusions, "seats left", available calendar days |
| Night | `--brand-night-light`, `--brand-night`, `--brand-night-forest` | splash, footer, dark panels, the closing call to action |
| Photographs | `--brand-scrim`, `--brand-glass`, `--brand-photo` | text scrims over photos, glass badges, the loading colour |
| Information | `--brand-blue`, `--brand-red` | links and destructive states |
| Type | `--font-sans`, `--font-display`, `--type-heading-weight`, `--type-heading-track`, `--type-eyebrow-track`, `--type-body-size`, `--type-body-leading` | family, weight, tracking, rhythm |
| Shape | `--radius-card`, `--radius-chip`, `--radius-control`, `--radius-panel`, `--radius-large`, `--radius-pill`, `--radius-notch*`, `--radius-cap`, `--radius-arch` | cards, inputs, plates, pills, cut corners |
| Depth | `--shadow-*` and `--text-shadow-*` | cards, buttons, the photo frame, focus rings |
| Motion | `--ease-*`, `--dur-*`, `--motion-*-ms`, `--reveal-*`, `--rise-*`, `--press-scale` | reveals, hover, the splash zoom, count-up |

### The motion system

Reveals are one shared language, not a per-page effect:

| Token | Governs |
| --- | --- |
| `--reveal-distance`, `--reveal-scale` | how far and how large a block travels as it arrives |
| `--reveal-duration`, `--reveal-ease` | the curve of that arrival |
| `--reveal-stagger` | the gap between siblings in a marked group |
| `--reveal-threshold` | how much of the stage a block crosses before it counts as arrived |
| `--rise-distance`, `--rise-scale` | the phone's artboard-scaled lift |
| `--press-scale` | touch press feedback |

`system.css` holds the one rule set; `src/motion.js` only toggles `is-in` /
`is-out`. The phone stage and the desktop window hand the same engine a scroller,
so both behave identically and retune together. Blocks replay when they leave the
stage, and anything sitting on screen is forced visible, so a missed scroll event
or a late font can never leave a section blank.

Type is the one thing a client usually supplies as files: `--font-sans` / `--font-display`
name the families the page loads. Point those at the client's families and the whole site
re-types — including the two families loaded from Google Fonts, which are named in the
`@import` at the top of `theme.css`.

## Keeping it honest

```sh
node preview/tokencheck.mjs   # fails on an undefined var(), or any colour, radius,
                              # shadow or duration that appears outside theme.css
npx vite build                # the real proof: Tailwind + lit still compile
npm test                      # content and behaviour tests, untouched by a theme swap
```

The guard is deliberately blunt — mask mattes (`#000` gradients used only as an alpha
stencil) and `border-radius: 0|50%` are the only exemptions. If it fails, the fix is
almost always to name the value in `theme.css` and ask for it by role.

## Proof artefacts

| File | What it shows |
| --- | --- |
| `preview/home-frame-01..05.webp` | phone home in scroll order, default brand |
| `preview/home-mobile-full.webp`, `home-mobile-sheet.webp` | the whole phone home, stitched |
| `preview/desk-home.webp` | desktop home at 1440 × 900 |
| `preview/pkg-frame-01..02.webp`, `contact-frame-01.webp` | other phone screens after migration |
| `preview/brand-default-*.webp` / `brand-emerald-*.webp` | the same screens under two brands, one attribute apart |
