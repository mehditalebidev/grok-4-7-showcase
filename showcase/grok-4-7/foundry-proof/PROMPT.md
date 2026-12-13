# Foundry Proof

Build a static page at `index.html` with `./style.css` and `./app.js`. No build step, no CDN, no remote fonts, no service worker, and no upload. English only. Paths to local files are relative.

## Purpose

Foundry Proof is a local font specimen, set like a printer’s proof sheet. On open, before any file is chosen, show a house sample in the system stack `Palatino, "Palatino Linotype", Georgia, serif`. Label it exactly “House sample · system font”.

The hero is a waterfall of “The quick brown fox jumps over the lazy dog” at 72, 48, 36, 24, and 18 px, large to small. A second specimen line shows “Hamburgefontsiv” and “0123456789” in the active font. A compact alphabet shows A–Z and a–z. For the house sample, mark every letter present. Do not invent a glyph count, file size, or table count for the house sample; use an em dash.

The primary action is a drop zone whose lead text is “Drop a .ttf or .otf”. Accept drag-and-drop and a focusable file input. Read the file as an ArrayBuffer in the browser. Do not send it anywhere and do not store the bytes.

## SFNT parse

Accept a file only when the name ends in `.ttf` or `.otf` (any case) and the first four bytes are an SFNT version: `0x00010000`, `OTTO`, `true`, or `typ1`. Otherwise show a clear error and leave the current specimen on screen. A bad file must not blank the page.

Bytes 4–5, big-endian, are `numTables`. Each table record is 16 bytes from offset 12: 4-character tag, checksum uint32, offset uint32, length uint32. You do not need to verify checksums.

From the `name` table, read uint16 count at +2 and uint16 stringOffset at +4, then that many 12-byte records: platformID, encodingID, languageID, nameID, length, offset. Decode name IDs 1 (family), 2 (subfamily), 4 (full name), and 6 (PostScript name). Platform 3 and platform 0 are UTF-16 BE. Platform 1 may be treated as Latin-1. Prefer platform 3 US English (language `0x0409`), then other platform 3 English, then any platform 3, before Mac names.

From `maxp`, read uint16 `numGlyphs` at offset 4. If `maxp` is missing or out of range, show an em dash, never a guessed count.

Show full name, family, subfamily, PostScript name, glyph count, file size in KB to one decimal, and table count.

Load the bytes with `new FontFace` and `document.fonts.add`, then paint the waterfall, the second line, and the alphabet in that font. Use a generated family name such as `FoundryProof1`. If FontFace fails, still show the parsed names and say that the preview could not load. Keep the previous letters on screen.

Offer a second sample sentence, “Sphinx of black quartz, judge my vow”. Store the choice under `grok-4-7:foundry-proof:sentence`. Remember the last successful family display name under `grok-4-7:foundry-proof:last-family`. Never store font bytes. If storage throws, keep the session working and show a short note.

For a real font, the alphabet caption is “A–Z and a–z: Not measured”. The glyph count from `maxp` must still be the real value. The specimen number starts at `No. 001` for the house sample and increases only when a preview loads.

## Download

A `<button>` labelled “Download specimen” draws the active sentence at all five sizes, plus Hamburgefontsiv, the figures, the specimen number, the label, and the file record, onto a canvas and downloads a PNG. It must work for the house sample. Enter activates the button because it is a real button. The canvas uses the same family that is on screen.

## Visual identity

Paper `#f4f1ea`. Ink `#1a1a1a`. Spot red `#c83c2b` only for the drop rules, the specimen number, and a CSS-only “PROOF” stamp in the corner. UI chrome uses `"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`. The waterfall uses the active font. Hairline rules, generous margins, square corners. No purple, no rounded card grid, no dark mode. Set `color-scheme: light`.

Shell: a compact top bar with `← mehditalebi.dev` linked to `https://mehditalebi.dev/` and the title “Foundry Proof”. Footer text: `Built with Grok 4.7 · mehditalebi.dev`, with the site name linked to `https://mehditalebi.dev/`.

## Interaction

At 390px, scale the waterfall down, keep the drop zone on the first screen, and do not allow horizontal page scroll. Under `prefers-reduced-motion`, the stamp must not animate. A short opacity fade is allowed only when the user has no reduced-motion preference. Show visible `:focus-visible` outlines on links, radios, and the download button, and a focus ring on the drop zone when the file input is focused.

## Acceptance

- The house specimen, including the fox sentence at 18, 24, 36, 48, and 72 px, is visible before any file is chosen.
- A dropped `.ttf` or `.otf` updates the name, the real `maxp` glyph count, the table count, the file size, and the waterfall.
- A non-font file shows an error and does not blank the page.
- If the bytes parse but `FontFace` fails, the names remain and the page says the preview could not load.
- “Download specimen” produces a PNG for the house sample and for a loaded font.
- A stranger can finish the primary action with no console error on a phone width and on a desktop width.
