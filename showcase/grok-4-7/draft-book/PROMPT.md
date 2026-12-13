# Draft Book

Build a static page at `index.html` with `./style.css` and `./app.js`. No build step, no CDN, no remote font, and no remote script. English only. Do not add a service worker, a bundler, a package.json, or a README.

## Title and shell

The title is Draft Book. It is a hand-weaving draft, not a spreadsheet. The top bar is compact and uses the page colors. On the left, a link reads `← mehditalebi.dev` and points to `https://mehditalebi.dev/`. On the right, the title is Draft Book. The footer reads `Built with Grok 4.7 · mehditalebi.dev`, and the site name links to `https://mehditalebi.dev/`.

## Mechanic

The visitor edits three grids. The cloth drawdown updates at once. The loom is fixed: 8 shafts, 8 treadles, 24 warp ends, and 24 picks.

- `threading[end]` is a shaft index from 0 to 7. One shaft per end.
- `tieup[treadle][shaft]` is true when that treadle raises that shaft.
- `treadling[pick]` is a treadle index from 0 to 7.
- For each pick and each end, the warp shows if `tieup[treadling[pick]][threading[end]]` is true. Otherwise the weft shows.

Open on a finished 2/2 twill, unless a saved draft or a valid hash is present. A valid hash wins over the saved draft. The hash wins on structure only. Saved yarn colors still apply when the browser has them. If there is no saved yarn, use indigo and madder.

The opening twill is:

- Threading repeats shafts 0, 1, 2, 3.
- Tie-up: for each treadle `t` in 0..3, raise shafts `t` and `(t + 1) mod 4`. Leave treadles 4..7 and shafts 4..7 unused.
- Treadling repeats 0, 1, 2, 3.
- The caption is exactly: `2/2 twill. Click a cell to change the cloth.`

The cloth is the large hero. On a wide screen it sits on the left. On a narrow screen it comes first. Threading, tie-up, and treadling sit beside it or below it. Shaft 1 is the bottom row of the threading and of the tie-up. Pick 1 is the top row of the cloth and of the treadling.

Controls:

- A click on a threading cell sets that end to that shaft, one mark per end.
- A click on a tie-up cell toggles that shaft on that treadle.
- A click on a treadling cell sets that pick to that treadle.
- Preset buttons Plain weave, 2/2 twill, and Point twill each replace the whole draft. Plain weave is a checker: threading and treadling alternate 0, 1, treadle 0 lifts shaft 0, and treadle 1 lifts shaft 1. Point twill uses the threading repeat 0, 1, 2, 3, 3, 2, 1, 0, the same 2/2 tie-up, and straight treadling 0, 1, 2, 3, so the cloth shows a point or chevron rather than a straight diagonal. After a preset, the caption names that weave and still ends with `Click a cell to change the cloth.` A draft that matches no preset says `Custom draft. Click a cell to change the cloth.`
- Warp color and weft color are `<input type="color">`. Defaults are indigo `#1e3a6e` and madder `#9c3b3b`. They recolor the cloth at once.
- “Download cloth” exports a PNG of the drawdown only, solid warp and weft cells, file name `draft-book-cloth.png`.
- “Copy link” writes `#d=` plus a base36 encoding of the threading, the tie-up, and the treadling, then copies the full URL. Pack 208 bits, most-significant bit first: 24 shaft ids at 3 bits each, then 24 treadle ids at 3 bits each, then 64 tie-up bits in treadle-major order (shaft 0 to 7 inside each treadle). Encode that integer as base36. On decode, pad to 208 bits so leading zeros survive, and reject any value that needs more than 208 bits or any character outside `0-9a-z`. A valid hash on load replaces the twill. An invalid `d=` value shows a short note and falls back to the saved draft or the twill.
- Save the current draft, including both colors, to `localStorage` key `grok-4-7:draft-book:draft` whenever the visitor changes it. Do not write storage merely because the page opened. If storage throws, keep the session and show a short note. Do not log that failure to the console. Reload restores the saved draft unless a valid hash is present.

Every editable cell is a `<button>` with an accessible name in this shape: `End 3 shaft 2`, `Treadle 4 shaft 2`, `Pick 5 treadle 1`. Numbers are 1-based. Arrow keys move a focus ring inside the current grid and do not wrap. Use one tab stop per grid (roving tabindex). Show a visible `:focus-visible` outline.

## Visual identity

Page `#e7dcc8`. Ink `#2a2118`. Walnut rule `#6b4a32`. Indigo and madder as above. Font stack: `Georgia, "Iowan Old Style", "Palatino Linotype", serif`. Section labels use small caps. Grids use hairline walnut rules. Cloth cells are slightly larger than the draft cells. Make it look like a bound book: a paper ground, a stitched walnut spine, and a ruled plate around the cloth. No neon, no dark UI, no rounded dashboard cards, and no drop-shadow cards. Set `color-scheme: light`.

## Layout and motion

At 390px, put the cloth first, then the controls, then the drafts stacked. The page does not scroll horizontally. A grid may scroll inside its own box. At desktop width, keep the cloth beside the drafts and large enough to read as the hero. Under `prefers-reduced-motion`, do not flip, spring, or run a long tween. State changes are instant.

## Done when

- The opening cloth is clearly a 2/2 twill diagonal.
- Plain weave becomes a checker, and point twill becomes a chevron. Both differ from the straight twill.
- One tie-up click changes the cloth.
- The PNG download works.
- The hash round-trips: encode, parse, and get the same cloth.
- A saved draft survives reload, and a valid hash wins over that saved structure.
- A stranger can complete the primary action with no console error, at a phone width and at a desktop width.
