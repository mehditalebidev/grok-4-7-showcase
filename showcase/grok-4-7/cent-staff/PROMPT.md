# Cent Staff

Build a static pitch trainer named Cent Staff. Files: `index.html`, `style.css`, and `app.js` in this folder. No bundler, no CDN, no remote fonts, no service worker, no README. English only. Relative paths only (`./style.css`, `./app.js`).

## First view

A walnut vocal booth, not a dark dashboard. Background `#12100e`, amber `#e7a23a`, paper meter `#f3e6d0`, ink `#2a2118`. UI font stack: "Arial Narrow", "Helvetica Condensed", "Nimbus Sans Narrow", sans-serif. Note names use Georgia, "Times New Roman", serif only. No purple gradient, no card grid, no images. CSS screws on the paper and a CSS lamp glow are welcome.

The hero is a large cents arc from −50 to +50 with the needle at rest on 0. An amber band marks ±8 cents. Above it, the sentence “Hold a perfect fifth above A”. The target is E5 at 660.0 Hz (A4 × 3/2), shown as a serif note name and on a small treble staff. A primary button says “Play the drone”. The page is useful before a microphone exists.

Top bar: left link “← mehditalebi.dev” to https://mehditalebi.dev/, and the title Cent Staff. Footer: “Built with Grok 4.7 · mehditalebi.dev”, and the site name links to https://mehditalebi.dev/.

## Audio

Create one AudioContext on the first click, key, or touch, then call `resume()`. Do not start audio before that gesture.

- Drone: a quiet sine at A4 (440 Hz) plus a softer sine one octave below (220 Hz), both to the speakers. “Play the drone” starts them. “Stop” ramps them to silence. Space toggles the drone. The drone pitch stays on A4.
- Target pitch = 440 × interval ratio. Show the note name and the Hz.

Intervals, in order:

- minor third 6/5 → C5
- major third 5/4 → C#5
- perfect fourth 4/3 → D5
- perfect fifth 3/2 → E5 (default)
- minor sixth 8/5 → F5
- major sixth 5/3 → F#5
- octave 2/1 → A5

Sentence: “Hold a {name} above A”, except “Hold an octave above A”. Buttons select each interval. ArrowLeft and ArrowRight move through the list and wrap. Digit keys 1–7 select the same list. Do not take arrow keys from the demo slider.

## Meter

“Listen” calls `getUserMedia({ audio: true })`, connects a MediaStreamSource to an AnalyserNode (`fftSize` 2048), and reads pitch. Pitch is normalized autocorrelation on the time-domain buffer. Search lags for about 80–1000 Hz. Take the first strong local peak (that peak is one period), then parabolic interpolation. Ignore low RMS. Cents = `1200 * log2(heard / target)`.

Status text is exactly one of: Listening, Demo tone, Silent. Show heard Hz, the cents, and flat, in tune (within ±8 cents), or sharp. Keep a short history of recent cents as a thin trace on the same canvas as the arc.

If permission fails or the browser has no mic, do not dead-end. Switch to Demo tone and show “Microphone unavailable. A demo tone is on the meter.” Feed an OscillatorNode into the same AnalyserNode, not the speakers. Start it about +18 cents from the target. The slider “Tune the demo” moves that oscillator from −40 to +40 cents. The cents readout and the needle must follow the slider. The Demo tone button works even when the mic works.

Connect the analyser through a zero-gain node to the destination so the graph keeps running without playing the mic or the demo tone.

The needle eases toward the reading. Under `prefers-reduced-motion`, the needle jumps with no easing.

Hold drill: while the heard tone stays within ±8 cents, a timer climbs. If it stays outside for more than about 400 ms, the hold resets. Save the best seconds in `localStorage` under `grok-4-7:cent-staff:best-hold`. Show the best. If storage throws, keep the session and show a short note.

## Layout and checks

Real buttons and a real range input. Visible `:focus-visible` outlines. At 390px the arc stays on screen, controls wrap, and the page does not scroll sideways. The same is true on a desktop width.

Done when:

- Play the drone makes a tone only after the click, and Stop silences it.
- The demo slider moves the cents readout and the needle.
- Interval buttons change the target note, the Hz, and the sentence at the top.
- The best hold survives a reload.
- A stranger can use the page with no console error.
