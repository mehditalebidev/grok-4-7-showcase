# Tooth Count

Build a static gear bench called Tooth Count.

Open with a 20-tooth driver meshed to a 40-tooth gear. The driver turns at 60 rpm clockwise. A meshed gear turns at `driverRpm * driverTeeth / gearTeeth` and in the opposite direction. Chains follow the same rule from the driver. Gears that are not within about 6% of the ideal center distance `(teethA + teethB) * module` are “not meshed” and do not turn.

Turn starts and stops the motion. Drag gears. Tooth-count buttons set the selected gear to 8, 12, 16, 20, 24, 30, 40, or 48. Mesh snaps the selected gear onto the nearest neighbor at the correct distance. Add and Remove edit the train (the driver stays). Copy link writes `#g=teeth,x,y;...`. Persist in `grok-4-7:tooth-count:train`. Arrow keys nudge.

Visual: cyanotype, white lines on `#0b3a5b`, yellow pencil notes `#f2e27a`, Courier. Top bar `← mehditalebi.dev`. Footer `Built with Grok 4.7 · mehditalebi.dev`. No CDN. No service worker. If `prefers-reduced-motion` is set, Turn does not spin the drawing; the numbers still update.
