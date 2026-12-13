# Wind Window

Build a static kite game called Wind Window.

The kite sits on an arc above a flyer. A pale safe window moves as the wind shifts. Left and Right (keys or hold-buttons) accelerate the kite along the arc. Inside the window, score rises, and it rises faster near the edge. Outside, a strain bar fills. At full strain the line snaps, the score is kept if it beats the best, and Restart begins again at once.

The window starts wide and narrows. The wind’s sway grows after a few seconds. Fly is the primary button. It starts the round and, on that gesture, a quiet loop of filtered noise. `prefers-reduced-motion` does not stop the rules; it only skips decorative motion. There is no decorative motion beyond the kite, so the rules always run.

Save the best score in `grok-4-7:wind-window:best`.

Visual: kite-festival poster. Sky `#7ec8e3`, tissue red `#e23d3d`, cream `#fff8ee`, ink `#1c2c4a`, Century Gothic or Trebuchet, a huge uppercase title. Top bar `← mehditalebi.dev`. Footer `Built with Grok 4.7 · mehditalebi.dev`. No CDN. No service worker. Playable at 390px.
