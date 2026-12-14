# Ripple architecture

Ripple answers two questions separately. The Angular tracer explains *why a route should run*. The comparison explains *what changed on that route*. Intent affects only the second answer. A CLI coordinates the modules so local commits, pull requests and benchmark cases use the same pipeline.

## Data flow

```mermaid
flowchart TD
    local[Commit and first parent] --> cli[Node CLI]
    pr[PR merge base, head SHA and intent] --> action[Read-only Action run]
    action --> cli
    cli --> tracer[Angular tracer: Git paths and two static indexes]
    tracer -->|Trace with routes, paths and unresolved files| runner[Runner: isolated base and head builds]
    flows[Same trusted flows, build recipe and mock fixtures] --> runner
    runner -->|Base and head captures| compare[Compare signals and classify by route]
    tracer -->|Route presence and coverage| compare
    cli -->|Parsed intent| compare
    compare --> report[report.json]
    runner --> images[PNG assets]
    compare --> images
    report --> ui[Static Angular report UI]
    images --> ui
    report --> summary[Run summary and artifact]
    summary --> comment[Trusted publisher verifies run and updates origin PR comment]
```

## Stack decision

Exact proposed pins below come from public npm release metadata checked on 12 December 2026. Use native ESM and the verified local Node 24.16.0 runtime. At the implementation gate, install approved dependencies into their owning workspaces, lock transitive packages, and smoke-test a lazy Angular template, browser capture and image comparison together. Metadata establishes compatibility constraints; runtime integration remains a scheduled test.

| Owner | Selected stable release | Fit and constraint |
| --- | --- | --- |
| Booking and report-ui | Angular core, router and compiler 22.3.3, Angular CLI 22.3.1, Material/CDK 22.3.3 for booking | Static Angular builds can be served locally or shipped with the report. Match framework peers and the Material/CDK patch pair. [Core](https://registry.npmjs.org/@angular/core/latest) · [CLI](https://registry.npmjs.org/@angular/cli/latest) · [Material peers](https://registry.npmjs.org/@angular/material/latest) |
| Workspace | TypeScript 6.0.3 | Angular compiler-cli 22.3.3 accepts TypeScript >=6.0 and <6.1. The stable latest tag is 7.0.2. Choose the latest compatible stable 6.0 patch. Node 24.16.0 satisfies Angular's Node 24 floor of 24.15.0. [Angular compatibility](https://angular.dev/reference/versions) · [Compiler peers](https://registry.npmjs.org/@angular/compiler-cli/22.3.3) · [TypeScript release](https://registry.npmjs.org/typescript/6.0.3) |
| Tracer | ts-morph 28.0.0 + @angular/compiler 22.3.3 | Resolve TypeScript symbols in each revision and parse Angular templates. Keep ts-morph compiler objects internal. Pass source locations and strings across the Angular parser boundary. [ts-morph](https://registry.npmjs.org/ts-morph/28.0.0) · [Angular compiler](https://registry.npmjs.org/@angular/compiler/22.3.3) |
| Runner | playwright 1.66.0 + axe-core 4.14.1 | Playwright supports Node >=20 and pins its browser tooling. Inject the local axe distribution at settled checkpoints. [Playwright](https://registry.npmjs.org/playwright/1.66.0) · [axe-core](https://registry.npmjs.org/axe-core/4.14.1) |
| Compare | pixelmatch 8.0.0 and pngjs 7.0.0 | Decode PNGs into RGBA buffers, compare equal-sized images, and encode the overlay. Declare the decoder directly when importing it. [pixelmatch](https://registry.npmjs.org/pixelmatch/8.0.0) · [pngjs](https://registry.npmjs.org/pngjs/7.0.0) |

## Workspace boundaries and public interfaces

These signatures describe future entry points. Each workspace currently has only a private manifest and a source directory.

| Folder | Public interface | Owns |
| --- | --- | --- |
| `packages/contracts/` | `Trace`, `Capture`, `Finding`, `ReportV1` | Versioned, serializable data. No Angular or browser imports. |
| `packages/tracer/` | `trace({repo, baseSha, headSha, routeInventory}): Promise<Trace>` | Read Git diff, resolve Angular ownership and attach evidence paths. |
| `packages/runner/` | `capture({revision, side, trace, recipe, flows, fixtures, artifactDir}): Promise<Capture>` | Build a disposable checkout, serve the build, execute flows for routes present on that side and tear down processes even on failure. Build and serve commands come from a trusted adapter. |
| `packages/compare/` | `compare({trace, base, head, intent, artifactDir}): Promise<ReportV1>` | Diff observations and write diff PNGs. Compare depends only on contracts, image I/O and normalization rules. |
| `packages/cli/` | `ripple --base <sha> --head <sha> [--intent <route>]` | Resolve refs once, coordinate modules, write report.json. Exit 0 clear, 1 review, 2 incomplete or invalid invocation. Preserve partial evidence on operational errors. |
| `apps/report-ui/` | `loadReport(url): Promise<ReportV1>` | Validate and render one JSON file, including both sides and findings. Resolve local PNG links relative to it. A static sample uses the same format. |
| `packages/action/` | PR event → CLI invocation → run artifact/summary; trusted completion event → comment update | Translate CI metadata into CLI inputs and present the result. Planned workflow files belong in `.github/workflows/`. |
| `apps/booking/`, `flows/`, `benchmark/` | Demo build recipe, named checkpoint flows, labeled case manifest | The application being measured, the journeys and the independent scoring oracle. |

## JSON handoffs

The [complete JSON Schema, draft 2020-12](architecture/report.schema.json) defines the report root and reusable `$defs/trace`, `$defs/capture`, `$defs/checkpoint` and `$defs/finding`. Each module validates its handoff against the matching definition. All documented fields are required; nullable evidence represents a missing side of a difference. The UI fetches one report JSON and loads images on demand. Trace and capture objects are embedded unchanged in that JSON.

For example, one element of `findings` for an intended step-2 change could be:

```json
{
  "route": "/booking/step-4",
  "checkpoint": "confirm",
  "signal": "request",
  "kind": "changed",
  "classification": "possible-side-effect",
  "detail": "Confirmation now submits two travellers.",
  "baseEvidence": "POST /confirm {\"travellers\":1}",
  "headEvidence": "POST /confirm {\"travellers\":2}",
  "diffImage": null,
  "changedPixels": null
}
```

Enforce cross-record invariants in addition to shape validation. Both captures must match their expected SHA and side. Each selected route has a unique entry and a known set of required checkpoint IDs in the trusted flows. Join on route and checkpoint, never capture order. Validate coverage before scoring differences. A route absent from one index produces a route addition/removal only when absence is established. A failed index, build, flow, missing asset or missing checkpoint yields an incomplete verdict with a next action. Preserve successful observations. When revision resolution itself fails, exit 2 with a diagnostic before producing a revision-bound report.

Canonicalize mock request query and JSON body keys while preserving values, repeated requests and array order. Compare multisets of requests, console errors and axe rule/target pairs. Classify changes only after computing all deltas. Exactly one valid standalone `ripple-intent: /route` line marks that route's differences intended. Missing, unknown, malformed or repeated intent classifies all deltas as possible side effects. Incomplete takes precedence over review, which takes precedence over clear.

## Tracer choice and fallback

Run `npm run --silent trace -- <base> <head>` at the repository root. The tracer compares the two supplied commits directly. For PRs, supply the merge base as the first ref. Stdout contains the standalone Trace JSON. Invalid refs or a missing fallback inventory when static analysis finds no routes exit with status 2 and a diagnostic on stderr.

`changedFiles` records Git status, path and nullable oldPath. Deletions use the base path. Renames use the head path and retain the base path in oldPath. A route path contains ordered edges from one changed file to one URL on one revision. For a global rule or an uncertain change, `mode: all` and the file/reason entries explain selection. Other proven paths remain available. An ignored-only diff has changed files, empty routes and no unresolved entries.

The tracer targets literal Angular route tables, standalone component metadata, local TypeScript imports/re-exports, injected class tokens, literal resource URLs and element selectors. It traces files as units. An ordinary import can conservatively include a consumer even if the changed symbol is unused. Indirect providers and computed metadata may broaden selection. Runtime-generated URLs require a maintained inventory. The demo uses `apps/booking/routes.inventory.json` from each revision. For other projects, optional route arguments following the refs supply a common fallback inventory.

| Option | What works | Cost and limits |
| --- | --- | --- |
| TypeScript compiler API directly + Angular template parser | Full access to symbols, aliases and source spans; can emit evidence from compiler nodes. | Requires more code for project loading, reference traversal and consistent node handling across revisions. |
| **ts-morph + Angular template parser** | Project and symbol navigation simplify the path from a changed file to a consumer. Angular parsing handles inline and external template syntax. | Adds a compiler wrapper and per-revision memory cost. Angular DI and route ownership still need explicit rules. |

Choose the second option for a solo implementation. Open one read-only project per revision, build compact indexes, then release each project. Use Git name-status with rename detection and NUL-delimited paths. Trace both old and new paths for deletions and renames. Resolve imports/re-exports, constructor and literal-token injection, component selectors in their compilation scope, template/style ownership and literal lazy routes. Traverse reverse edges with cycle detection. Save one complete witness path per changed-file/route/revision association (for example, shared service → injected step component → lazy route).

Dynamic imports, computed routes, ambiguous providers, unresolved selector scopes, global configuration and files without a proven owner trigger `mode: all`. Preserve known paths and list unresolved files and reasons. Run the union of base and head routes, using the checked-in four-route inventory and independent flow registry to cross-check discovery. If enumeration or replay is incomplete, report incomplete coverage. Never silently narrow selection to intent.

## Repeatable capture

The booking runner and standalone specs share the interactions in `flows/booking-flows.ts`. The booking specs assert prices. Ripple's replay runs the same actions on both revisions, records the rendered definition label, value and viewport bounds at `review-total`, and completes confirmation even when prices differ. A final `flow-end` checkpoint captures events after the last action, including the quote POST on step 2. An interrupted flow retains earlier checkpoints and attempts a diagnostic `flow-error` capture.

The optional v1 checkpoint field `observation` carries the label, value and bounds. Its optional `labelBounds` records the rectangle occupied by the rendered label text. A visual finding can use the two observed values as its plain-text detail. For equal-size images with changed pixels, optional `previews.before` and `previews.after` reference matching crops with a border around the local changed pixels. For a changed observed value with label bounds on both sides, the preview includes the original label and value pixels from each screenshot and shortens the horizontal gap between the fields. Both previews use the same source columns. Otherwise the comparator prefers a differing pixel within the observed element and falls back to the first differing pixel. The full originals and full diff preserve the original spacing and all changes outside the preview. Older reports continue to display their available evidence.

Each side records per-route coverage with required checkpoint IDs and a status of `passed`, `not checked` (missing flow) or `error`. Incomplete coverage takes precedence over review. Matched earlier checkpoints can still yield findings. Each named checkpoint stores its screenshot, a fresh axe scan, and request/error occurrences since the preceding checkpoint.

Booking builds use disposable Git checkouts, each revision's lockfile and a loopback static server. The registered route flows, browser and mock data come from the invoking workspace. Run the local adapter against trusted booking revisions. Its checkout isolates build outputs but executes build code with the local user's permissions.

- Pin the same OS image, bundled Chromium revision, font files and font configuration for both builds. Use a 1280 × 800 CSS-pixel viewport, scale factor 1, light scheme, UTC and a fixed locale. Wait for `document.fonts.ready` and the flow's explicit ready assertion.
- Install a fixed clock before navigation. Use a seeded mock catalogue, stable IDs and deterministic request fulfilment. Start each route/side in a clean browser context with the same seed. Block service workers and unexpected external network requests.
- Request reduced motion, disable CSS transitions and screenshot animations, hide the caret, and explicitly settle asynchronous UI updates. Capture identical named checkpoints. Freeze only documented noise; keep changing booking values observable.
- The booking comparator uses pixelmatch threshold 0.01 and includes anti-aliased pixels. Identical Windows Chromium builds at threshold zero differed at 8–17 edge pixels per affected screenshot, by at most one intensity level per channel. Both original PNGs are preserved. Different dimensions produce a visual finding with both sizes. A missing capture is incomplete. [Playwright screenshots](https://playwright.dev/docs/screenshots)

## GitHub Actions trust boundaries

`ripple.yml` starts on PR opens, reopens, pushes, and edits. New runs cancel older runs for the same PR. Its Action adapter calls the existing tracer and booking runner against immutable revisions. A completed report keeps the workflow green even when it flags findings or incomplete coverage. A tooling failure fails the workflow. `ripple-publish.yml` reads a separate compact summary artifact and uses fixed Markdown labels and validated counts. The comment links to the verified run and, when available, the downloadable evidence artifact. The publisher becomes active after its workflow reaches the default branch. Local Action tests run from the repository root with `node --test packages/action/test/analyze.test.mjs` and `python -B -m unittest discover -s packages/action/test -p 'test_*.py'`.

1. **Execution.** Use a disposable GitHub-hosted runner for the untrusted build, PR event `pull_request`, default permissions empty, execution job `contents: read`, checkout with credential persistence disabled. Pin action dependencies by full commit SHA. Compare the event's merge base and head SHA, use trusted flow and recipe definitions for both sides, bound runtime and artifact size, and expose no secrets, signing credentials, privileged caches or write token to builds. Avoid running PR code in a privileged event. [GitHub secure use](https://docs.github.com/en/actions/reference/security/secure-use)
2. **Input.** Read PR text as data from the event JSON, cap its length, parse only a standalone intent line and match an enumerated route. Pass validated refs and values as argument arrays. Avoid interpolation into shell scripts, workflow commands, filenames and HTML. Render report strings through Angular text binding. Permit only validated relative PNG paths under the artifact root.
3. **Publication.** For origin PRs use a separate default-branch workflow on `workflow_run` completion with only `actions: read` and `pull-requests: write`. Run trusted code without checking out the PR. Use GitHub run metadata to verify repository, workflow identity, event, PR association and current head SHA. Consume only a bounded, schema-validated summary of enum verdicts and integer counts. Treat artifacts as untrusted data, never execute them or publish their HTML to a trusted origin. Construct the artifact link from the verified run. Update only the bot's marked comment and discard stale completions. For fork PRs keep the execution summary and downloadable artifact only. [GitHub workflow events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run)

## Overview counts and evidence

The Overview counts screens and groups the runner's raw findings for review. Within a route, checkpoint and intent classification, one removed request and one added request with the same method and full path/query appear as one changed request with both bodies. Ambiguous matches remain separate. Visual findings on the same route can share an entry when their classification, kind, detail, changed-pixel count and both original PNG byte sequences match. Unreadable images remain separate. Each entry retains the original finding numbers and checkpoints. The report JSON preserves the runner's original records.

## Testing Ripple on Ripple

Run unit and contract tests on every commit. Once two buildable wizard revisions and the CLI exist, run Ripple on each new commit against its first parent with identical flows. Preserve a separate merge-base-to-head comparison for the PR. A push containing three commits needs three individual comparison records, even when the final state is clean. The [daily task](PLAN.md#daily-commit-check) covers bootstrap commits, intent and evidence.

| Layer | Behaviour to prove |
| --- | --- |
| Tracer | Assert dependency paths, cycles, alias DI, lazy routes, template/style ownership, renames/deletions, and full coverage on uncertainty. Compare selected routes to known fixture ownership. |
| Runner | Replay all required checkpoints on identical builds twice. Exercise request-only changes, dimensions, font readiness, timeouts, partial failures and cleanup. |
| Compare and contract | Golden reports cover all four signals, route presence, invalid intent, partial captures and verdict precedence. Validate handoffs, rejected versions and local asset paths. |
| UI and Action | Open the static sample, navigate by keyboard, inspect all four signal types. Test read-only forks, malformed summaries, stale runs, a multi-commit push and an idempotent origin comment. |
| Independent benchmark | Freeze B01–B15 and expected unintended route/signal pairs before tuning: 4 visual, 4 request, 3 console, 4 axe. Add 4 intended-only controls. Run each case independently on a pinned base. Report caught/15, missed pairs and unexpected flagged pairs, controls with any false alarm/4, and incomplete cases. Retain case-level evidence. |

A quiet self-check covers the observed wizard journeys. A bug in Ripple's tracer or comparator could suppress its own warning. Run known positive fixtures, clean controls and the independently labeled benchmark alongside self-testing.
