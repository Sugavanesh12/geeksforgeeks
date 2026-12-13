# Ripple evidence log

Record observed results and feedback as work progresses. Use **planned** for checks or artifacts that do not exist yet.

| Date | Stage | Task | Model | Reasoning effort | Why | Result | Commit | What I corrected |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-12 | Setup | Check tools and create repository setup files | GPT-6 (Codex) | Unavailable | Establish project scope and verification before implementation | Node v24.16.0, npm 12.0.2, and Git 2.54.0.windows.1 available. GitHub connector confirmed push and admin permission. Shell Git remote check failed at DNS. Playwright MCP connection, lint, tests, build, and benchmark are planned. | Planned | No user corrections recorded. |
| 2026-12-12 | Setup | Connect Playwright MCP | GPT-6 (Codex) | Unavailable | Verify browser tooling for later Ripple work | Enabled in Codex user configuration. A standalone MCP client initialized the server and verified that headless navigation produced the expected page heading. Loading the server in a fresh Codex chat remains to be verified. | Planned | No user corrections recorded. |
| 2026-12-12 | Setup verification | Navigate, snapshot and close via the chat's Playwright MCP tools | Codex | Unavailable | Resolve the previous open chat verification | Navigation and close succeeded. The accessibility snapshot exposed the title Example Domain and contained no heading node. | Uncommitted | No user correction. |
| 2026-12-12 | Planning | Specify acceptance criteria, stack and business and technical architecture | GPT-6.2-astra (Codex) | Unavailable | Connect reviewer decisions to route-level evidence and a reproducible implementation | Added SPEC.md and two architecture PNGs. | Uncommitted | User specified Angular for the frontend. The specification uses Angular for both the wizard and static report. |
| 2026-12-12 | Planning | Schedule solo delivery and extend contributor guidance | GPT-6.2-astra (Codex) | Unavailable | Give every task a completion test and protect measured results under schedule pressure | Added PLAN.md and extended AGENTS.md in place. Commands and benchmark results remain planned. | Uncommitted | User requested planning only and preservation of the existing AGENTS.md instructions. |
| 2026-12-12 | Architecture | Select compatible releases, define the report contract and create eight empty workspaces | GPT-6.2-astra (Codex) | Unavailable | Keep the Angular tracer isolated and make capture and comparison reusable | Verified npm release metadata. Selected TypeScript 6.0.3 within the Angular 22.3.3 peer range. Workspace-only lockfile, eight passing placeholder tests. | Uncommitted | User requested a Ripple comparison for every own commit. Added the daily parent-to-commit check and retained the PR-wide run. |

### Planning verification, 12 December 2026

Working directory for all checks is the repository root. No package manifest, lockfile, workspace build configuration or CI workflow exists in this checkout.

| Check | Command | Status | Exit | Result |
| --- | --- | --- | --- | --- |
| Lint | Pending manifest | Planned | — | No lint entry point. |
| Tests | Pending manifest | Planned | — | No application test entry point. |
| Build | Pending manifest | Planned | — | No application build entry point. |
| Planted-bug benchmark | Pending manifest | Planned | — | No runner. Catch rate, misses and false alarms have yet to be measured. |

Documentation checks ran at the repository root. `git diff --check` exited 0; the planning files were untracked. A separate Python check read the Markdown directly, resolved relative links, checked trailing whitespace and verified both 1540 × 820 PNG files. An initial assertion assumed 24 tasks and exited 1. The corrected check validated the actual requirement of dated tasks with a completion test in every row and confirmed 22 tasks across all 21 dates (exit 0).

### Architecture and skeleton verification, 12 December 2026

Working directory was the repository root for all entries. No commit exists yet. The first-parent comparison is planned until there are two buildable revisions and a runnable CLI.

| Check | Command | Status | Exit | Result |
| --- | --- | --- | --- | --- |
| Lint | Pending script | Planned | — | No lint entry point. |
| Tests | `npm.cmd test` | Passed | 0 | Eight private workspace manifests checked. Placeholder coverage only. |
| Build | Pending script | Planned | — | No application build entry point. |
| Benchmark | Pending script | Planned | — | Runner and planted cases are scheduled. |
| Lockfile | `npm.cmd install --package-lock-only --offline --ignore-scripts --no-audit --no-fund` | Passed | 0 | Only local workspace links resolved. |
| JSON contract | PowerShell `Test-Json` with `-SchemaFile docs/architecture/report.schema.json` | Passed | 0 | Accepted a v1 incomplete-run example; rejected the same payload with schemaVersion 2. |

### Booking demo verification, 12 December 2026

The user requested verification against the real repository after an earlier temporary-copy run. All results below were obtained from the repository root (`.`). Git reported branch `master`, no commits, and no configured remote. The final installation used the repository's `node_modules/` directory. The npm cache, temporary files and Playwright browser used a separate drive. Angular and Vitest used one worker each.

| Check | Command | Status | Exit | Result |
| --- | --- | --- | --- | --- |
| Clean install | `npm.cmd ci --offline --no-audit --no-fund` | Passed | 0 | Installed 327 locked packages. Earlier attempts hit insufficient disk space and a junction error. Lossless compression of large npm metadata cache files freed enough space for the local install. npm warned about four blocked dependency install scripts. |
| Lint | No script | Planned | — | No configured lint entry point. |
| Workspace and unit tests | `npm.cmd test` | Passed | 0 | Eight workspace checks and four Angular unit tests passed, including the rendered £270 review total. |
| Production build | `npm.cmd run build` | Passed | 0 | Generated dist/booking with four lazy step chunks. The first build failed with TS2347 in heading focus handling. The fix explicitly types the injected ElementRef. |
| Browser flows | `npm.cmd run test:flows` | Passed | 0 | Final run passed all 10 cases in 14.2 seconds. Four independent step specs and one end-to-end journey each ran on desktop and mobile Chromium viewports. Earlier run had six passes and four failures involving worker exits, insufficient resources and a timeout. |
| Ripple comparison and benchmark | No entry points | Planned | — | No first-parent revision or runnable Ripple CLI or benchmark exists. |

### B07 benchmark rehearsal, 12 December 2026

The user proposed planting booking bugs and committing fixes so Ripple can be checked against known outcomes. Added separate plant and fix patches for B07. No experiment commits exist yet.

| Check | Command | Status | Exit | Result |
| --- | --- | --- | --- | --- |
| Patch sequence | `git apply --unidiff-zero --directory=<isolated-test-results-folder> <patch>` | Passed | 0 | Applied both patches to copies of the affected files. Checked that the plant adds GBP to the shared payload and the fix restores the original confirmation source while retaining GBP at the quote call site. |
| Clean booking tests | `npm.cmd test` | Passed | 0 | Eight workspace checks and four booking tests passed from the repository root. Initial run failed with a temp-file rename error. The retry used a workspace temp directory. |
| Production build | `npm.cmd run build` | Passed | 0 | Clean booking built from the repository root. |
| Lint, B07 browser replay and Ripple benchmark | — | Planned | — | Lint has no entry point. Browser replay of the planted and fixed revisions and Ripple scoring are pending. |

### Booking stability verification, 12 December 2026

Ran all commands from the real repository root. The user supplied no specific screen error. The running booking dev server and its esbuild worker held native modules open. Two clean install attempts failed with `EPERM` (esbuild executable, then LMDB native module). Stopped the booking server for the clean install and restarted it after verification. The step 1 URL returned HTTP 200.

| Check | Command | Status | Exit | Result |
| --- | --- | --- | --- | --- |
| Clean install | `npm.cmd ci --offline --no-audit --no-fund` | Passed | 0 | Installed 327 packages. npm warned about four skipped dependency install scripts. |
| Tests | `npm.cmd test` | Passed | 0 | Eight workspace checks and four booking unit tests. |
| Production build | `npm.cmd run build` | Passed | 0 | Built the initial bundle and four lazy step chunks. |
| Playwright runs 1–3 | `npm.cmd run test:flows` | Passed | 0 each | 10/10 each run in 22.5s, 18.9s and 18.8s. Each run covered four steps and the full journey at desktop and mobile widths. |
| Lint and benchmark | No scripts | Planned | — | No runnable checks. |

No booking code or tests needed changes.

### Angular tracer, 13 December 2026

Wrote Git fixtures first. The initial run failed because the implementation module did not exist. A later shared-service fixture exposed an eager import that selected sibling routes. Corrected route-specific ownership and retained the expected route assertions.

| Check | Command | Status | Exit | Actual result |
| --- | --- | --- | --- | --- |
| Workspace tests (repository root) | `npm.cmd test` | Passed | 0 | 17 tracer fixture cases plus their parent test, 8 workspace checks and 4 Angular unit tests passed. Git fixtures required a writable temporary Git directory. |
| Production build (repository root) | `npm.cmd run build` | Passed | 0 | Angular emitted the booking application and four lazy chunks. Node runs the tracer TypeScript directly. |
| Booking trace (isolated Git repository of the booking sources) | `node <repository>/packages/tracer/src/main.ts HEAD~1 HEAD` | Passed | 0 | Changed the maximum party size in booking-state.ts from 4 to 3. Base c5e55d3b25339593050423e076caa9cf24617d92 and head 3aa63425744fae489c5c7e242c2ce9ef7d0658fd. One modified file, four routes in affected mode and zero unresolved files. Each step has an inject edge from the service, a lazy edge to its entry in main.ts and a route edge to its URL. PowerShell Test-Json validated the output against the trace definition. |
| Lint and planted-bug benchmark | No scripts | Planned | — | No runnable entry points. |

### Booking route-local tracer check

The user asked for a route-local check after the shared service selected all four routes. In a local clone under `test-results/`, changed the heading in `apps/booking/src/step-4.ts` from “Review your booking” to “Review your trip” and committed that single file. Ran `node <repository>/packages/tracer/src/main.ts HEAD~1 HEAD` from the clone. Exit 0. Comparing `548a4ba` with the local fixture commit `daec78a` selected only `/booking/step-4` in `affected` mode with zero unresolved files. Both revisions reported the same path from `step-4.ts` through its lazy route entry in `main.ts` to the URL.

### Runner and compare verification, 13 December 2026

Publication model `gpt-6.2-sol`. Reasoning effort unavailable. The supplied picker entry still contained the placeholders `<model>, <effort>`.

The user approved a separate runner and compare branch and a draft PR with `ripple-intent: /booking/step-2`. The commit includes source, tests, configuration and documentation. Generated evidence stays under the ignored `test-results/` directory.

All checks ran from the repository root. The identical control explicitly selected all four routes for two independent builds of `548a4ba`. The planted revision `212c3c1` changed only the displayed step 4 total. The actual tracer selected that route. The trusted flow captured the review screen before asserting £120.

| Check | Command | Status | Exit | Observed result |
| --- | --- | --- | --- | --- |
| Workspace and Angular tests | `npm.cmd test` | Passed | 0 | 34 Node test entries and 4 Angular unit tests passed, including missing-flow and missing-evidence cases. |
| Booking production build | `npm.cmd run build` | Passed | 0 | Generated the four lazy booking chunks. |
| Real-build control and plant | `npm.cmd run test:capture` | Passed | 0 | Control: 9 checkpoints per side, zero findings, clear. Plant: £130 observed, 71 differing pixels at review-total, one possible side effect. Head flow error and overall incomplete. |
| Browser signal fixture | `node --test packages/runner/test/signals.integration.test.ts` | Passed | 0 | Real Chromium captured and compared a changed API path, a new console error and an axe label violation. All were flagged without intent. This fixture also belongs to the test:capture command. |
| Existing wizard flows | `npm.cmd run test:flows` | Passed | 0 | All 10 desktop and mobile cases passed. |
| Report contract | PowerShell `Test-Json` against `docs/architecture/report.schema.json` | Passed | 0 | Validated both final reports in test-results/ripple/run-7ykmzo and run-h5rh7f. |
| Lint and full planted-bug benchmark | No scripts | Planned | — | No runnable entry points. |

The first cross-volume Git clone failed to hard-link objects. The runner now copies them. The initial identical control showed one-level RGB differences on 8–17 edge pixels in four checkpoints. A fixed pixelmatch threshold of 0.01 cleared two independent identical controls. An intervening head build failed before capture; its report correctly marked the route as an error. Build diagnostics now include the compiler output or exit signal. The final planted case completed both builds and detected the wrong total without changing the existing assertion.
