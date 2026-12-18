# Design markup (extracted)

The HTML behind every screen and board, extracted on 17 Dec 2026 from the canvas export
`Rose Wallet — expense tracker2.html` (80 MB, almost all of it repeated font files). This is the
second export, after the contrast decision (`../../design-request/RESPONSE-contrast.md`).

- `screens/NN-<Screen>.html` — same names and numbers as `../screens/<theme>/NN-<Screen>.png`.
  One file serves all three themes: colours, radii and shadows are token references such as
  `var(--surface-1)`.
- `design-system/<theme>/` — the Theme, Atoms, Molecules and Organisms boards. These use the
  theme's literal colour values, not token references.
- `design-system/Token-map.html`, `Design-notes.html`.

Use these for exact sizes, spacing, font sizes, token names, copy, and where each button
goes (`href`). Use the PNGs to see what a finished screen looks like.

Changed from the export, to keep the files small and readable:

- Fonts, the font CSS and the page runtime are removed. The files are for reading, not for
  opening in a browser.
- The table of token values is removed. The values are in `../unistyles/theme.ts`.
- Icon outlines are replaced by a short id (`…icon:ab12cd`). The same id is the same icon.
- One element per line.

The markup is web CSS. Translate it to React Native; do not copy it.

To extract a new export (files are matched to the names here by their `<title>`; a page with a new
title is reported and skipped, so add it by hand):

```
python3 -I extract.py "<export>.html" . .
```

Run on the first export, the script gives these files byte for byte.
