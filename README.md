# Taylor Tailored Health: source

Source for the static site at https://health.taylortailored.co.uk (branch `gh-pages` holds the built files; branch `main` holds the unreleased Android wrapper for My GP Notes and is unrelated to this code).

There is no server, no database and no account. Everything a person enters stays in their own browser.

## Layout

- `src/` the health notebook (plain JavaScript modules and CSS), the plain pages, and the new layer for the My GP Notes planner
- `extracted/planner-v10.3.0.html` the untouched previous planner. The build applies `tools/patch-planner.py` to it; each patch must match exactly once or the build stops
- `tools/build.mjs` one-command build into `dist/site`
- `tests/` browser checks (Playwright with axe-core) and storage unit checks. They use made-up data only

## Build and test

```
npm install
npm run build        # writes dist/site
npm run serve        # serves dist/site on http://localhost:8766
npm test             # in another terminal. Needs Chrome; set CHROME_PATH if it is not at /usr/bin/google-chrome
```

`tests/last-run.txt` is the run on the files that were published.

## Rules this code keeps

- Nothing a person enters is sent anywhere. The notebook page allows no network connections at all.
- No medical advice, triage, scores or interpretation. Reports say they were prepared by the patient or a carer and not checked by a clinician.
- One person's notes never mix with another's.
- A unit is never guessed for a reading.
- Stored data and backup files are checked before use.
- No health data in addresses, page titles, logs or analytics. There are no analytics.

## Releasing

1. `npm test` passes.
2. Tag the current `gh-pages` commit.
3. Copy `dist/site/*` over `gh-pages`, commit, push.
4. Fetch the live files and compare checksums with `dist/site`.
5. For later releases, leave the previous release's `assets/app.*.js` and `assets/tth.*.css` in place for one release.

To go back: revert the release commit on `gh-pages`, or reset it to the tag.

## Releases

| Version | Date | `gh-pages` commit | Notes |
|---|---|---|---|
| 11.2.0 | 22 December 2026 | see `gh-pages` | My GP Notes: the page for the GP (shown first) and the waiting-room screen (`src/planner-v112.*`). Version wording removed from the pages people see. Rollback point: branch `rollback-v11.1.2` |
| 11.1.2 | 20 December 2026 | `b9821dc` | Fix: My GP Notes bottom bar squeezed its count to one letter per line on phones about 360 px wide. Larger-text layout fixes. New `tests/phones.js`: a sweep of every main screen in Chrome, WebKit and Firefox at phone sizes. Rollback point: branch `rollback-v11.1.1` |
| 11.1.1 | 20 December 2026 | `d741e58` | The lock also seals My GP Notes appointment notes (`src/planner-lock.js`) and closes by itself after a chosen time; phone layout fixes from a review. Rollback point: branch `rollback-v11.1.0` |
| 11.1.0 | 20 December 2026 | `c6dda81` | Share, report QR code, photos for symptoms and the passport, optional passphrase lock (AES-GCM, key from PBKDF2), calendar reminders, tagged PDF, four guide pages. Rollback point: branch `rollback-v11.0.1` |
| 11.0.1 | 20 December 2026 | `1e1dd87` | Wording polish on the home screen. The staging check uses the page text now live on the main site |
| 11.0.0 | 20 December 2026 | `e0efe76` | First release of the notebook; planner restyled and linked |
| 10.3.0 | 19 December 2026 | `7c9b641` | Planner only. Kept on branch `rollback-v10.3.0` |

`extracted/www-codeblock-live.html` is a copy of the code block on https://www.taylortailored.co.uk/gp-notes that frames the planner. The staging check loads the planner inside it.
