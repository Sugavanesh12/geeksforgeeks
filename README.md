# Ripple

Ripple is a planned tool for spotting unintended UI side effects in Angular pull requests. It traces changed files to routes and runs the same Playwright flows against both builds to compare screenshots, API requests, console errors, and accessibility results.

Start with the [project plan](docs/PROJECT_PLAN.md) and [contributor instructions](AGENTS.md). The [evidence log](docs/EVIDENCE.md) records setup and verification results.

Run `npm run demo` for the booking wizard. Run `npm run --silent trace -- <base-ref> <head-ref>` for route impact JSON from two committed revisions. Use `npm test` for the workspace, tracer and booking unit checks, and `npm run test:tracer` for just the tracer fixtures. The [architecture](docs/ARCHITECTURE.md) describes the trace fields, supported Angular patterns and fallback inventory.

To replay a booking change, run these commands from the repository root with the locked packages and Playwright Chromium installed. Supply two revisions containing a buildable booking app.

```powershell
npm.cmd run --silent trace -- <base-ref> <head-ref> | Set-Content -Encoding utf8 trace.json
npm.cmd run capture:booking -- trace.json "ripple-intent: /booking/step-2"
```

Omit the intent argument to flag every observed difference. The booking adapter prints the path to a new `report.json` under `test-results/ripple/`. Keep the adjacent `assets/` directory with that file. Exit codes are 0 for clear, 1 for review and 2 for incomplete. Run `npm run test:capture` to exercise the identical-build control and the planted step 4 regression against the current Git HEAD.
