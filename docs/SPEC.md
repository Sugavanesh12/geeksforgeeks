# Ripple product specification

**Decision to support.** A booking developer changes shared code to fix step 2. Before merge, the reviewer needs to know whether step 4 now submits a different request, even if its screenshot looks identical. Ripple connects the diff to routes, replays a known journey on both revisions and puts unexpected behaviour first.

## Business view

![The author declares the target route. Ripple finds exposed screens, replays journeys and groups differences. The reviewer inspects side effects and decides whether to merge.](architecture/business.png)

| User | User story | Evidence of acceptance |
| --- | --- | --- |
| PR author | I can declare the screen I meant to change and reproduce the CI result locally. | Given a base SHA, head SHA and the PR line `ripple-intent: /booking/step-2`, the CLI and Action select the same routes and classify the same differences. |
| Reviewer | I can see why a route ran and whether the change reached another step. | A shared-service fixture displays the path from changed file through its consuming component to each affected route. An unresolved fixture lists all routes checked and the reason for fallback. |
| QA or demo judge | I can inspect the evidence behind a flag and judge detection quality. | A static sample opens at the verdict, links each flag to a route and signal, and shows benchmark catches, misses and false alarms with denominators. |

## Technical view

![Git revisions feed an Angular dependency tracer. Selected flows run against isolated builds. Normalized evidence is compared and packaged for the static Angular report.](architecture/technical.png)

| Layer | Proposed technology | Responsibility |
| --- | --- | --- |
| Demo frontend | Angular, Angular Router, Angular Material, TypeScript | Four lazy booking steps with a shared injected state service. Step 1 chooses a trip, step 2 edits travellers, step 3 picks extras, step 4 reviews and confirms. |
| Mock inputs | Angular HttpClient and Playwright route fulfilment | Send browser-visible requests for a fixed catalogue, quote and confirmation. Supply an in-browser fixture response for standalone demo use. Ensure the replay mode takes the browser network path so request changes remain observable. |
| Tracer and CLI | Git, Node.js, TypeScript compiler API, Angular template parser | Resolve symbols and aliases, template selectors and resource paths, DI tokens and lazy route entries. Build reverse edges to route owners. Use a thin Node command-line entry point. |
| Replay and comparison | Playwright Test, Chromium, axe-core, PNG decoding and pixel comparison (proposed pngjs and pixelmatch) | Capture evidence at named checkpoints. Run axe after the UI settles. Store relative asset paths beside versioned JSON. |
| Report frontend | Angular, Router, HTML and CSS | Build static files with hash navigation. Load a bundled sample by default and ship the run JSON and evidence assets with each report. |
| Tests and delivery | Node test runner for CLI fixtures, Angular CLI test runner for components, Playwright for journeys, GitHub Actions artifacts | Use the same CLI locally and in CI. Pin approved versions together at setup. Use a public repository and free tooling within available CI quotas. |

All packages above are proposals subject to the repository's dependency approval rule. No hosted analysis service is required.

## Acceptance criteria

1. **Demo.** Each of the four routes has one named flow, deterministic mock inputs and a checkpoint. A flow for a later step can seed prerequisite wizard state and start in a fresh browser context. A full journey carries the selected values through confirmation.
2. **Impact.** Compare the PR merge base with the captured head SHA. Index both revisions so deletions and renames retain their old consumers. Tests exercise imports, injected services, external templates, component selectors and lazy route mapping. For any changed path or dependency Ripple cannot trace, run the union of all demo routes and record the specific path and reason. Intent never narrows execution.
3. **Comparison.** Use identical flows, fixtures, viewport, clock, locale and browser version on both builds. Store base/head screenshots and a pixel diff, request method/path/query/body and counts, console errors, and axe rule/target pairs. Compare added, removed and changed records per checkpoint. Ignore only documented noise fields. Identical builds produce zero flags on repeat runs.
4. **Verdict.** One exact known route on a standalone PR intent line marks differences on that route as intended. A difference on any other route is a possible side effect. Missing, malformed, duplicate or unknown intent leaves all observed differences for review and explains why. Show intended differences too. A route present on only one revision is a route addition/removal. A failed build, missing required capture or failed flow on an existing route yields an incomplete result with a next action. Only a completed comparison with no unexpected differences can show a clear verdict.
5. **Report and CI.** The overview shows verdict and coverage first. Link to the impact map, screenshot slider and diff, request and console details, axe findings and benchmark results. Follow the palette and WCAG 2.2 AA target in the [project plan](PROJECT_PLAN.md). Check keyboard use, visible focus, reduced motion and mobile layout. Every status has text and an icon. On same-repository PR updates, attach the static report and update a summary comment. Fork PRs use read-only permissions and the run summary/artifact.
6. **Benchmark.** Freeze 15 isolated patches, a base revision, intended route and expected unintended route/signal pairs before scoring. Include four clean controls, one intended-only change per step. A bug is caught when at least one expected unintended pair is flagged. Record every missed expected pair even on a caught case. Count unexpected flagged pairs separately, deduplicated per case. Report catch rate as caught/15 and clean-control false-alarm rate as controls with any flag/4, alongside raw counts and incomplete cases. An incomplete case cannot count as a clean pass. Publish observed results even when detection misses the target behaviour.

## Non-goals

Other frameworks, automatic fixes, auth, accounts, databases, backends and confidential inputs are outside scope. The report supports a human merge decision. Coverage is limited to the declared flows, checkpoints and observable signals.

## Planning assumptions and biggest risks

| Assumption or risk | Design consequence or early test |
| --- | --- |
| One developer has roughly three focused hours per day from 12 December through 1 January (India time). | Deliver one vertical comparison early. Preserve the final two days for reruns and packaging. |
| The demo uses four known, parameter-free routes and one intended route per PR. | Use exact route matching. Choose Chromium and one desktop viewport for comparisons. Test report usability on mobile separately. |
| DI aliases, dynamic route factories or removed templates can hide consumers. | Prove a reverse path with fixtures or mark resolution uncertain and run every route. |
| Fonts, animation and nondeterministic network data can create false alarms. | Pin the runner and fixtures, disable motion during capture and compare identical revisions twice before calibrating any pixel tolerance. |
| Wizard guards or an in-memory HTTP interceptor could hide steps or requests. | Prove step 4 can start alone and that a request-body-only change appears in the first vertical slice. |
| A small benchmark can favour the detector or hide incomplete runs. | Freeze expected outcomes before tuning, publish per-case evidence, clean controls and the runner revision. |
