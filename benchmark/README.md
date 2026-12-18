# Booking benchmark

I wrote these patches with Codex. The catch rate describes this mock booking app and its recorded Ripple flows.

Run `npm run benchmark` from the repository root with the locked packages and Playwright Chromium installed. Each run checks out the pinned baseline in a temporary repository and applies each patch independently. The standard capture and comparison code scores all 15 regressions and four intended-only controls. Each run builds a fresh baseline and reuses its locked dependencies and base build across that run. Head builds and browser captures are fresh for every case. On Windows, set TEMP and TMP to a drive with space for the temporary builds if needed.

The frozen baseline, patch hashes, intended routes and expected route/signal pairs are in [expectations.json](expectations.json). A completed bug counts as caught when at least one expected pair is flagged. The table also records every missed pair on caught and uncaught cases, unexpected flagged pairs and incomplete runs. A control with a side-effect flag is a false alarm. An incomplete control is never a clean pass.

The command prints an output directory under `test-results/benchmark` and writes `results.md`, `results.json`, and report evidence for each case. An optional output directory can be passed with `npm run benchmark -- <directory>`. See the [two recorded runs](RESULTS.md) for scores and diagnoses. Run npm run lint to check Angular templates, TypeScript diagnostics, benchmark syntax and Git whitespace.
