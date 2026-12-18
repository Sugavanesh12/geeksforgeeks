# Ripple

**Ripple finds changes; you decide whether intended ones are correct.**

Ripple is a planned tool for spotting unintended UI side effects in Angular pull requests. It traces changed files to routes and runs the same Playwright flows against both builds to compare screenshots, API requests, console errors, and accessibility results.

Open the [Ripple report demo](https://sugavanesh12.github.io/ripple/) to explore the sample or load an extracted report.

The PR comment links to the browser report once deployment succeeds. Ripple publishes the booking demo's report and screenshots for the 20 most recently updated PRs. Each retained PR has one link that opens its latest published evidence. Older reports age out of the public site.

The public demo uses mock booking data. Anyone can view the reports and screenshots published on GitHub Pages, including saved copies after a report ages out. Use access-controlled hosting for private screens or code.

Start with the [project plan](docs/PROJECT_PLAN.md) and [contributor instructions](AGENTS.md). The [evidence log](docs/EVIDENCE.md) records setup and verification results.

Run `npm run demo` for the booking wizard. Run `npm run --silent trace -- <base-ref> <head-ref>` for route impact JSON from two committed revisions. Use `npm test` for the workspace, tracer and booking unit checks, and `npm run test:tracer` for just the tracer fixtures. The [architecture](docs/ARCHITECTURE.md) describes the trace fields, supported Angular patterns and fallback inventory.

To replay a booking change, run these commands from the repository root with the locked packages and Playwright Chromium installed. Supply two revisions containing a buildable booking app.

```powershell
npm.cmd run --silent trace -- <base-ref> <head-ref> | Set-Content -Encoding utf8 trace.json
npm.cmd run capture:booking -- trace.json "ripple-intent: /booking/step-2"
```

Omit the intent argument to flag every observed difference. The booking adapter prints the path to a new `report.json` under `test-results/ripple/`. Keep the adjacent `assets/` directory with that file. Exit codes are 0 for clear, 1 for review and 2 for incomplete. Run `npm run test:capture` to exercise the identical-build control and the planted step 4 regression against the current Git HEAD.

## Report overview

From the repository root, run `npm.cmd run report -- --port 4221` and open [the local Overview](http://localhost:4221/). The default sample replays a planted shared booking-state change with step 2 intent. The [earlier incomplete sample](http://localhost:4221/?report=sample/report.json) shows the assertion that stopped its flow. To inspect another run, serve the built site from `dist/report-ui/browser/`, place the run's JSON and adjacent assets in a subfolder such as `runs/latest/` on that site, and open `./?report=runs/latest/report.json`. Run `npm.cmd run test:report` for the desktop and mobile browser checks.
