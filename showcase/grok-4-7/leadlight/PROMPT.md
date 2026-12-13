# Leadlight

Build a static stained-glass puzzle called Leadlight.

The window is a 6×6 grid that starts as one clear pane. A cut splits one rectangular pane along a full grid line, either down or across. Color applies to a whole pane, not a single cell. Eight levels give a target and a cut limit:

1. Left cobalt, right ruby, 1 cut.
2. Top amber band, lower emerald, 1 cut.
3. Four quadrants, 3 cuts.
4. Three horizontal stripes, 2 cuts.
5. A 2×2 cream canton, 2 cuts.
6. A middle band split into cobalt and emerald, 3 cuts.
7. A 2×2 amber center, 4 cuts.
8. An emerald frame with a cobalt center, 4 cuts.

The level is won only when every cell matches and the cuts used are within the limit. Undo and Restart are always available. Beating a level opens the next. Store the best cut count and the unlock in `grok-4-7:leadlight:*`.

Visual: a dark glazing bench `#2a2428`, black lead, jewel colors cobalt, ruby, amber, emerald, and cream. Top bar `← mehditalebi.dev`. Footer `Built with Grok 4.7 · mehditalebi.dev`. No CDN. No service worker. The grids fit a 390px screen.
