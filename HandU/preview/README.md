# Home screen previews (phone layout)

Screenshots of the phone stage at **390 × 844**, captured from the running site and scaled
down to the 352-wide artboard the mobile design was drawn on.

| File | What it is |
| --- | --- |
| `home-mobile-full.png` | The whole phone home page as one image, 390 × 2722. |
| `home-mobile-sheet.png` | The same page as a two-column sheet (828 × 1424), easier to read. |
| `home-frame-01.png` … `04` | The page in phone-height frames, in scroll order. Frame 04 is the last 190 px. |
| `desk-home.png` | The desktop home page at 1440 × 900, unchanged by the phone redesign. |

Order of the page, top to bottom: app bar → Kaaba photograph with headline, deck and pilgrim
count → next-departure ticket floating over the photo → four shortcut medallions → featured
packages (horizontal cards) → group-travel banner → why choose us → "More Than a Trip"
video banner → how it works → testimonial carousel → FAQs → closing call to action → footer.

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
convert $(ls home-frame-*.png | sort) -append home-mobile-full.png
convert home-mobile-full.png -crop 390x1400+0+0 +repage col-a.png
convert home-mobile-full.png -crop 390x1322+0+1400 +repage -background '#fff' -gravity north -extent 390x1400 col-b.png
montage col-a.png col-b.png -tile 2x1 -geometry +12+12 -background '#e8e3d8' home-mobile-sheet.png
rm col-a.png col-b.png
```

`node preview/geodesk.mjs` takes the desktop reference shot (`preview/desk-home.png`).
