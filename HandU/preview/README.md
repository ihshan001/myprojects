# Home screen previews (phone layout)

Screenshots of the phone stage at **390 × 844**, captured from the running site.

| File | What it is |
| --- | --- |
| `home-mobile-full.png` | The whole home page as one image, 390 × 6181. |
| `home-mobile-sheet.png` | The same page as a two-column sheet (884 × 3376), easier to read in a viewer. |
| `home-frame-01.png` … `08` | The page in phone-height frames, in scroll order. Frame 08 is the last 273 px. |

Order of the page, top to bottom: app bar → Kaaba photo → next-departure countdown card →
shortcut tiles → sticky section bar → "Why Travel With Us?" → who we are with stats and
trust badges → featured packages → "Simple steps to your journey" → gallery strip →
testimonials → FAQs → closing call to action and footer.

## Re-taking them

The site must be running (`npm run build && PORT=4173 npm start`), then:

```sh
LD_LIBRARY_PATH=/tmp/al2023/lib PORT=4173 node preview/shoot.mjs
```

`LD_LIBRARY_PATH` points at the NSS libraries that `@sparticuz/chromium` ships, which this
sandbox needs. The script installs nothing; it uses `playwright-core` and
`@sparticuz/chromium` as dev dependencies. It freezes reveal animations and the countdown so
each frame is complete, then writes the frames. Stitch them with:

```sh
cd preview
convert $(ls home-frame-*.png | sort) -append home-mobile-full.png
convert $(ls home-frame-0[1-4].png | sort) -append col-a.png
convert $(ls home-frame-0[5-8].png | sort) -append col-b.png
montage col-a.png col-b.png -tile 2x1 -geometry +26+0 -background '#0b1d33' home-mobile-sheet.png
rm col-a.png col-b.png
```
