# Flavor Kin

Build a static page called Flavor Kin. It is a flavor-compound graph for home cooks.

Open with Clove selected. Draw Clove in the center and up to ten ingredients that share an aroma compound with it. Label each line with the compound (eugenol, anethole, citral, pyrazines, and the rest of a fixed set of about forty ingredients). Search filters the list. Clicking a name moves the focus.

A plate holds three ingredients. The page states which pairs share a compound and which do not. Copy link writes `#focus=&plate=`. Download draws a PNG of that sentence. Persist the focus and plate in `localStorage` under `grok-4-7:flavor-kin:state`. A hash in the URL wins over storage.

Visual: enamel spice tins on cream paper (`#f6efe2`), paprika (`#c4482d`), parsley green (`#2f6b45`), Trebuchet-style type. Top bar: `← mehditalebi.dev`. Footer: `Built with Grok 4.7 · mehditalebi.dev`. No CDN, no service worker, relative paths only. Work at 390px width. Honor `prefers-reduced-motion`.
