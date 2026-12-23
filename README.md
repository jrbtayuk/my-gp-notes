# Taylor Tailored Health: web host branch

This branch (`gh-pages`) is the static site served at https://health.taylortailored.co.uk (version 11.3.0, built 2026-12-23).
It is separate from `main`, which holds the My GP Notes Android app.

- `index.html` and `assets/`: the Taylor Tailored Health app (health notebook, reports, privacy dashboard).
- `gp-notes/index.html`: the My GP Notes appointment planner (one self-contained file). It is also shown inside https://www.taylortailored.co.uk/gp-notes in a frame.
- `privacy/`, `accessibility/`, `about/`: plain pages.
- `sw.js`: keeps the site's own files so it opens offline.

These files are build output. The source is on the `health-source` branch. Do not edit these files by hand.
