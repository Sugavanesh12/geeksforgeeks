# Ripple

Ripple traces Angular changes to affected routes, compares those routes before and after a PR, and flags possible side effects. See [the project plan](docs/PROJECT_PLAN.md).

- Keep changes small and focused. Add tests for every feature.
- Use mock data. Keep secrets and employer code, screens, and data out of the repository.
- Ask before adding any dependency.
- Keep work within the Angular demo, tracing, Playwright comparisons, CLI, report site, GitHub Action, and benchmark scope.
- Update [the evidence log](docs/EVIDENCE.md) for every task before committing. Record verified results and user corrections. Use `Unavailable` when the model or reasoning effort cannot be verified.

Done means the requested behavior is covered by tests, available checks pass, and actual results and any blocked or planned checks are recorded. Use `$ripple-verify` to verify changes.

## Repository map

- `docs/` holds the existing project brief, [specification](docs/SPEC.md), [dated plan](docs/PLAN.md), evidence log and architecture images.
- `apps/booking/` and `apps/report-ui/` are skeletons for the Angular Material wizard and static Angular report.
- `packages/cli/` coordinates the separate tracer, runner, compare and contracts workspaces. The action workspace adapts CI events to the CLI. See the [architecture](docs/ARCHITECTURE.md) for public interfaces.
- Planned `flows/` contains one seeded Playwright flow per route. Planned `benchmark/` contains patch cases, controls, frozen expectations and scoring.
- Planned `.github/workflows/ripple.yml` invokes the CLI. Generated builds and run artifacts belong outside tracked source, apart from the curated mock sample.

## Commands

Work from the repository root. Run `npm test` for the dependency-free workspace placeholder checks using Node 24.16.0. Follow the [daily commit check](docs/PLAN.md#daily-commit-check) and record actual coverage. Use `git status --short` for working changes and `git diff --check` for tracked edits; inspect new files separately. The other implementation commands below are planned.

| Planned command | Purpose |
| --- | --- |
| `npm ci` | Install the approved locked dependencies once a lockfile exists. |
| `npm run demo` | Serve the mock Angular booking wizard. |
| `npm run lint` | Check source and Angular templates. |
| `npm run build` | Build the demo, CLI and static report. |
| `npm run ripple -- --base main --head HEAD --intent /booking/step-2` | Compare two revisions and write a local report. Use the actual base ref if it differs from main. |
| `npm run benchmark` | Run the 15 isolated bugs and four clean controls, then publish raw counts. |

## Implementation and testing rules

- Use Angular and TypeScript for the frontends. Keep tracing and scoring independent of the report UI. Share one report contract and comparison implementation between local and CI entry points.
- Use immutable revisions, reset fixture state between flows and normalize only documented noise. If any change cannot be traced, select every route and report the reason.
- Pair each task with its completion test in the dated plan. Cover known impact, unresolved changes, identical builds, intended changes, unexpected changes and interrupted captures.
- Run verified lint, tests, build and benchmark commands in that order. Log the working directory, actual command, exit code and result. Mark absent checks planned and missing prerequisites blocked.
- For delivery, link route-level evidence from the static report, check keyboard and mobile use, and record benchmark catches, misses and false alarms from a completed run.
