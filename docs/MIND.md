# Taylor Tailored Health — Mind: Phase 1 preview (20 Dec 2026)

File: index.html (single file, no network requests, CSP blocks all external connections). NOT deployed. Not integrated into the health app yet (my-gp-notes / taylor-tailored-app repos are not attached to this project).

## Implementation tracker
| Feature | Status | Tested | Notes |
|---|---|---|---|
| Dashboard (6 actions, fictional demo) | Implemented | Headless Chromium 360px smoke test | Talk and Understand-myself tiles disabled: need clinical review |
| Emotional check-in (24 emotions, intensity, context, body) | Implemented | Smoke test | Memory-only by default; device save is explicit |
| Urgent help (any screen) | Implemented, starter numbers | Opens, shows UK list | Numbers NOT yet verified against official sources; needs clinical review before release |
| Grounding, breathing, thought check | Implemented | Not tested | Nothing stored |
| History (text list), delete all | Implemented | Not tested beyond save | No pattern insights (deliberately off) |
| Report builder (recipient defaults, selective switches, editable preview, copy/txt/print) | Implemented | Preview content tested | Sensitive sections off by default for non-clinician recipients; no sending, no links |
| Themes: light/dark/contrast, larger text, "Make this easier" | Partly | Larger text only | Real one-question-per-screen mode, low-stimulation, dark/contrast switchers not wired to UI yet |
| PDF export, timeline, AI companion, questionnaires, Understand Myself, i18n | Not started | - | Blocked on licensing/clinical review (see below) |

Status words: Implemented = code exists. Tested = only what is listed. Nothing is independently reviewed or released.

## Honest limits
- Smoke test only (check-in -> report preview -> urgent dialog). No axe, Lighthouse, screen reader or real-device testing yet.
- 1px horizontal overflow at 360px was masked with overflow-x:hidden; real cause to find.
- No research register, DPIA, hazard log or competitor review written yet: only the structure below.

## Next steps
1. Attach health repos; port into the existing design system and gh-pages build (coordinate with the GP notes thread; do not hand-edit gh-pages).
2. Evidence register + hazard log (start: false reassurance, urgent-help failure, unintended disclosure, report inaccuracy, AI misuse).
3. Licence check for PHQ-9/GAD-7/WHO-5/AQ-10/ASRS/ISI before any scored instrument. Until then only unscored reflection.
4. Independent clinical and privacy review of crisis pathways before public release.
5. Mind Companion (AI) stays behind a feature flag; none built.
