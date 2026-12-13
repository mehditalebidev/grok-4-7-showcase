# Inkwell

Build a static nonogram game called Inkwell.

Eight hand-made grids, from a 5×5 dot to a 10×10 tower. Clues are the run lengths of the solution. The player fills cells or marks them empty. The grid is solved when every row and column run matches its clue, not when it matches a hidden picture by accident of a second solution only — generate clues from the solution and accept any fill that reproduces those clues.

Show level name, a running timer, par, and the best time. The clock starts on the first edit. Restart clears the grid at once. Beating a level unlocks the next. “Check clues” turns wrong lines red. “Reveal one” fills a single correct cell and adds 15 seconds. Save best times and the unlock count in `grok-4-7:inkwell:*`.

Keys: arrows move, Enter fills, X marks, Backspace clears. On a phone, a Mark button switches the tap. Cells stay inside a 390px page.

Visual: newsprint `#f7f3e8`, black ink, red pencil `#d64545`, Cambria or Georgia, Courier for the numbers. Top bar `← mehditalebi.dev`. Footer `Built with Grok 4.7 · mehditalebi.dev`. No CDN. No service worker.
