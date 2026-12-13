# Ripple

Ripple is a planned tool for spotting unintended UI side effects in Angular pull requests. It traces changed files to routes and runs the same Playwright flows against both builds to compare screenshots, API requests, console errors, and accessibility results.

Start with the [project plan](docs/PROJECT_PLAN.md) and [contributor instructions](AGENTS.md). The [evidence log](docs/EVIDENCE.md) records setup and verification results.

Run `npm run demo` for the booking wizard. Run `npm run --silent trace -- <base-ref> <head-ref>` for route impact JSON from two committed revisions. Use `npm test` for the workspace, tracer and booking unit checks, and `npm run test:tracer` for just the tracer fixtures. The [architecture](docs/ARCHITECTURE.md) describes the trace fields, supported Angular patterns and fallback inventory.
