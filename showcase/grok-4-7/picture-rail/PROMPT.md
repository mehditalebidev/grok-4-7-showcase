# Picture Rail

Build a static gallery wall called Picture Rail.

Open with four public-domain paintings already hung: Seurat’s Grande Jatte, Monet’s Water Lilies, and two Van Gogh works from the Art Institute of Chicago. The visitor drags them on a plaster wall under a brass picture rail. A search box calls `https://api.artic.edu/api/v1/artworks/search` with `query[term][is_public_domain]=true` and no API key. Hang adds a result to the wall (maximum eight).

If the request fails, search the embedded eight-work catalog instead and show the exact badge text `Sample / Simulated data`. Images use the IIIF URL `https://www.artic.edu/iiif/2/{image_id}/full/400,/0/default.jpg`. If an image fails, keep a flat color plate and the label.

Copy link writes `#w=id,x,y;...`. Persist the wall in `grok-4-7:picture-rail:wall`. A hash wins over storage.

Visual: plaster `#e6e1d8`, brass `#8a6a3b`, Gill Sans or Trebuchet, small-cap labels. Top bar `← mehditalebi.dev`. Footer `Built with Grok 4.7 · mehditalebi.dev`. No CDN scripts, no service worker, relative paths only, usable at 390px.
