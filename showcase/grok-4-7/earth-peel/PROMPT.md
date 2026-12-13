# Earth Peel

Build a single static page that compares four world-map projections. The page is a copperplate atlas, not a dashboard. No build step, no CDN, no remote fonts, and no remote scripts. Use `./land.json`, `./style.css`, and `./app.js` with relative paths.

## Mechanic

Load `./land.json` with `fetch`. It is a JSON array of closed coastline rings. Each ring is `[longitude, latitude]` pairs in degrees (Natural Earth, public domain, simplified). If the fetch fails, show a visible error in the map frame and do not draw an empty ocean.

Draw the coasts and a 30° graticule in four projections. Globe is active on first load, centered near latitude 20°, longitude −20°, so Africa, Europe, and part of the Americas read as a globe.

1. Plate carrée: x = longitude, y = −latitude. Break a stroke when the longitude jumps by more than 180°.
2. Mercator: x = longitude in radians, y = ln(tan(π/4 + φ/2)) with φ in radians. Skip points with absolute latitude above 78°.
3. Sinusoidal: x = λ · cos(φ), y = φ. λ is relative to the center longitude. φ is relative to latitude 0. Split strokes at the date line.
4. Orthographic globe. φ1 and λ0 are the center. Use the standard formulas. If a point is on the back hemisphere (cos c < 0), break the stroke. Do not draw the hidden hemisphere across the disk. Dragging rotates λ0 and φ1. Clamp φ1 to about ±80°. On the flat projections, dragging pans the center longitude, and the latitude when the view uses it.

Fill land `#cbb98a`. Paint the ocean `#d5e2ea` as the globe disk or as the flat map’s frame. Stroke coasts and the graticule in `#8c5a3c`.

A Distortion button toggles Tissot marks on a 30° grid. Project each mark’s center and two nearby points (about 2° of arc, equal ground distance) through the same projection, then draw the ellipse. Draw a short cross if the scale blows up. On the globe the marks stay nearly circles. On Mercator they grow toward the poles. Skip marks on the back of the globe.

Share the view in the hash `#p=globe&lat=20&lon=-20&tissot=1`. Read it on load. A hash wins over storage. Copy link writes the hash, then copies `location.href`. Save the last view in `localStorage` under `grok-4-7:earth-peel:view` when the user changes the projection or the center. If storage throws, keep the session working and show a short note.

Pointer and touch drag on the canvas. Arrow keys nudge the center by 10°. Left and Right change longitude. Up and Down change latitude. Every control is a real button, with a visible focus outline.

`prefers-reduced-motion`: dragging still moves the map. Do not add inertia or other motion.

## Visual identity

Paper `#f3efe4`. Ocean `#d5e2ea`. Land `#cbb98a`. Coast and graticule `#8c5a3c`. Ink `#24170f`. Title face: `Didot, "Bodoni MT", "Times New Roman", serif`. Small labels: `"Palatino Linotype", Palatino, Georgia, serif`. A thin double rule around the map. No neon, no satellite imagery, and no UI cards.

Shell: a compact top bar with `← mehditalebi.dev` linking to `https://mehditalebi.dev/` on the left and the title Earth Peel on the right. Caption: “Drag the earth. Watch the projection stretch it.” Projection buttons under the title: Globe, Mercator, Sinusoidal, Plate carrée. Also Distortion and Copy link. One credit line under the map: “Coastlines: Natural Earth, public domain.” Footer: “Built with Grok 4.7 · mehditalebi.dev”, and the site name links to `https://mehditalebi.dev/`.

The map is the hero and at least 70% of the width on a desktop. On a 390px screen it is full width, the buttons wrap, and the page does not scroll sideways.

## Acceptance checks

- Continents are recognizable in all four projections.
- Dragging the globe rotates it and does not draw the back of the earth across the disk.
- Mercator stretches high latitudes more than plate carrée.
- Distortion draws marks and can hide them. Globe marks stay nearly circles. Mercator marks grow toward the poles.
- Copy link restores the same projection and center on a fresh load. A hash wins over storage.
- A failed coastline fetch shows an error instead of a blank ocean.
- The page works with the keyboard and with touch, at phone width and at desktop width, with no horizontal scroll.
