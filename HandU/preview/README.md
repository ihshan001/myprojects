# Home screen previews (phone layout)

Screenshots of the phone stage at **390 × 844**, captured from the running site and scaled
down to the 352-wide artboard the mobile design was drawn on.

| File | What it is |
| --- | --- |
| `home-mobile-full.webp` | The whole phone home page as one image, 390 × 3679. |
| `home-mobile-sheet.webp` | The same page as a two-column sheet (828 × 1864), easier to read. |
| `home-frame-01.webp` … `05` | The page in phone-height frames, in scroll order. Frame 01 is the whole arrival screen. |
| `desk-home.webp` | The desktop home page at 1440 × 900, unchanged by the phone redesign. |
| `pkg-frame-01..02.webp`, `contact-frame-01.webp`, `book-frame-01.webp` | The other phone screens, captured the same way. |
| `brand-default-*.webp`, `brand-emerald-*.webp` | The same phone and desktop screens under two brands — the proof that a reskin is one attribute. |

For how the theme itself is structured — and how to hand a different client a different
look — see [`THEMES.md`](THEMES.md).

Order of the page, top to bottom: app bar → Kaaba photograph with headline, deck and pilgrim
count → next-departure ticket floating over the photo → four shortcut medallions → featured
packages (horizontal cards) → group-travel banner → why choose us → "More Than a Trip"
video banner → gallery rail → how it works → testimonial carousel → FAQs → closing call to
action → footer.

## Re-taking them

The site must be running (`npm run build && PORT=4173 npm start`), then:

```sh
LD_LIBRARY_PATH=/tmp/al2023/lib PORT=4173 node preview/shoot.mjs /home home
```

`LD_LIBRARY_PATH` points at the NSS libraries that `@sparticuz/chromium` ships, which this
sandbox needs. The script installs nothing; it uses `playwright-core` and
`@sparticuz/chromium` as dev dependencies. It walks the stage so every reveal has fired,
freezes the countdown, then writes the frames. Stitch them with:

```sh
cd preview
# the last 20 px of every full frame is the stage's own foot fade; trim it
# so the stitched sheet does not repeat the band at each seam
for i in 01 02 03 04; do convert home-frame-$i.webp -crop 390x828+0+0 +repage /tmp/fp_$i.webp; done
convert home-frame-05.webp /tmp/fp_05.webp
convert $(ls /tmp/fp_*.png | sort) -append home-mobile-full.webp
convert home-mobile-full.webp -crop 390x1872+0+0 +repage col-a.webp
convert home-mobile-full.webp -crop 390x1871+0+1872 +repage col-b.webp
montage col-a.webp col-b.webp -tile 2x1 -geometry +12+12 -background '#e8e3d8' home-mobile-sheet.webp
rm col-a.webp col-b.webp
```

`node preview/geodesk.mjs` takes the desktop reference shot (`preview/desk-home.webp`).

`node preview/tokencheck.mjs` is the theme guard: it fails if a stylesheet uses a token
nobody defines, or if a colour, radius, shadow or duration appears outside
`src/styles/theme.css`.

`node preview/brandshot.mjs emerald /tmp/bs` captures the default brand and the
`data-brand="emerald"` brand side by side, for the phone and the desktop.
