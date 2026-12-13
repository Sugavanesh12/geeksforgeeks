# Solo delivery plan

**Deadline: 1 January 2027, India time.** Start on 12 December with one developer, mock data and a public repository. Dates are inclusive. Each row describes one work item and its completion test. Implementation begins after planning and package approval.

| Milestone | Date | Task | Completion test |
| --- | --- | --- | --- |
| Scope | Dec 12 | Agree on route names, intent semantics, fallback and architecture. | Walk through a step-2-only change, a shared-service change and an unresolved change against the [specification](SPEC.md). |
| Fixtures | Dec 13 | Select compatible free package versions and scaffold the approved Angular and Node workspaces. | From a clean checkout, install the locked dependencies and run the starter test and production build. |
| Fixtures | Dec 13 | Write the 15 bug case IDs and four controls with expected route/signal pairs. | Check unique IDs, independent base revision and denominators against the benchmark design below. |
| Demo | Dec 14 | Build the four lazy Material steps and shared booking state. | Complete a mock booking and assert step 4 shows the choices from steps 1–3. |
| Demo | Dec 15 | Define four seedable flows and deterministic network fixtures. | Start each flow alone in a fresh context and verify its checkpoint and observed request. |
| Vertical slice | Dec 16 | Resolve two Git revisions, build each in isolation and serve on separate loopback ports. | Use two fixture commits and verify each port serves its own revision. Force a build failure and verify cleanup and an incomplete result. |
| Vertical slice | Dec 17 | Compare step 4 PNG and request records and emit the first JSON report. | Identical runs agree twice. A changed confirmation body appears even with identical screenshots. |
| Tracing | Dec 18 | Map TypeScript imports and lazy route entries to routes. | A step-local import selects one route and a shared import selects its two fixture routes. |
| Tracing | Dec 19 | Follow injected tokens and template/resource ownership. | Change a shared provider, child selector template and external style in separate fixtures and assert each reverse path. |
| Tracing | Dec 20 | Combine old/new route maps and make uncertainty explicit. | Rename a template, delete a route and introduce an unresolved dynamic reference. Verify old ownership, route removal and full-route fallback respectively. |
| Comparison | Dec 21 | Capture console errors and axe results at each checkpoint. | Plant a console-only regression and an unlabeled control. Assert route, checkpoint, error text or axe rule/target. |
| CLI | Dec 22 | Connect tracing, replay and intent parsing to one command with documented exit codes. | Run intended-only, outside-intent, malformed-intent and interrupted-flow fixtures. Assert verdict, exit code and evidence paths. |
| Report | Dec 23 | Build the Angular overview, impact map and static sample loader. | Serve the exported directory, open a route from the map and refresh the deep link. Verify fallback reason and coverage. |
| Report | Dec 24 | Add before/after slider, pixel diff and signal details. | Use the keyboard to compare a planted change and locate a request, console and axe delta. |
| Report | Dec 25 | Cover mobile layout, focus, reduced motion and empty/error guidance. | At a narrow viewport, navigate all views by keyboard, inspect status text and focus, and run axe on the sample. |
| Action | Dec 26 | Run the CLI on PR updates and upload the static report even for flagged or incomplete runs where evidence exists. | Open a mock same-repo PR, push a second commit and verify the artifact and summary match the latest head SHA. |
| Action | Dec 27 | Update a single summary comment from a trusted reporting step and handle read-only PRs. | Confirm one updated comment on the origin PR and a run summary/artifact on a fork PR with read-only access. |
| Benchmark | Dec 28 | Implement isolated patches and four controls against a pinned mock baseline. | Apply each independently and verify its intended and planted effects directly against the frozen labels. |
| Benchmark | Dec 29 | Run the 19 cases and score flags against the manifest. | Reconcile per-case rows with caught, missed, false-alarm and incomplete totals. Check scoring with a hand-counted fixture. |
| Benchmark | Dec 30 | Publish results and diagnose misses or false alarms. | Reopen a hit, a control and any miss from the benchmark page. Reproduce the evidence from the recorded revisions. |
| Release buffer | Dec 31 | Rehearse the public demo from a clean checkout. | Run the documented checks, download and serve the CI artifact, and walk through the reviewer decision. Record actual results in the evidence log. |
| Delivery | Jan 1 | Package the sample and measured scorecard with reproduction instructions. | A fresh browser opens the sample, follows a flag to its evidence and reaches the scorecard. Check links and record any unfinished work. |

## Daily commit check

- **Every workday, beginning Dec 12:** run `npm test` on every new commit, including changes to Ripple itself. Record the SHA, first parent, intent, check command, outcome and any correction in the development log or CI run. Before the comparison CLI and buildable demo exist, record “Ripple planned” beside the actual test result. A root commit has no parent; once buildable, use it as an identical-build baseline.
- **Dec 17 vertical slice:** for buildable parent/child pairs, exercise the available checkpoint and label the result partial. On Dec 22, exercise all four signals through the CLI. Compare each commit with its first parent, using a commit-message intent line or explicit local intent. If absent, review every observed difference. Preserve full-route fallback for untraceable changes, including changes to Ripple's tooling.
- **Dec 26 CI task:** enumerate every newly pushed branch commit, including intermediate SHAs in a batch. Reconcile by SHA on retries and new branches against commits already checked; compare merge commits with their first parent. Retain one result per pair and tool/flow revision. Keep a separate merge-base-to-head check with PR-description intent. A failed or unavailable baseline stays visible as incomplete. Backfill earlier buildable pairs when the CLI becomes available.
- **Daily completion test:** reconcile the day's commits with recorded results or explicit bootstrap limitations. Demonstrate a two-commit push where the second commit reverses the first; the first commit's finding must remain discoverable even if the PR-wide run is clear. Run targeted unit tests throughout and reserve the full 19-case benchmark for the planned benchmark milestone and detection-rule changes once available.

## Benchmark design

Start rehearsing bug and fix pairs as soon as the booking baseline is committed. Keep each pair on a separate experiment branch and run its targeted Playwright flow on the clean, planted and fixed revisions. Record all three SHAs and expected findings. Once Ripple runs, compare the clean baseline with both heads to see whether Ripple catches the regression and clears it after the fix. The first rehearsal is the [B07 quote currency case](../benchmark/B07-request-body/README.md).

Use one independent patch per bug. Allocate B01–B04 to visual changes (spacing, clipping, hidden text, alignment), B05–B08 to requests (path, method, body, duplicate), B09–B11 to console errors (initialization, selection, confirmation), and B12–B15 to accessibility (name, label, accessible button name lost after an update, invalid ARIA value). Each patch has a declared intended step and a known side effect on another step. Rotate shared service, shared component, template and lazy-route dependencies. Keep the oracle outside the detector. Retain raw deltas and benchmark each revision under the same runner settings. See the [scoring rules](SPEC.md).

## Cut order if behind

1. At the Dec 17 gate, drop optional wizard polish, extra form fields and animations. Keep the four executable journeys and real browser-visible mock requests.
2. At the Dec 22 gate, limit precise tracing to the documented Angular patterns exercised by the demo. Route unsupported constructs through the visible run-all fallback.
3. At the Dec 25 gate, use a text path list for the impact map and a plain table for benchmark results. Defer animated graphs and extra themes beyond the planned light/dark palette.
4. At the Dec 30 gate, spend the release buffer on rerunning incomplete cases and packaging the artifact. Defer optional presentation work. Record remaining gaps explicitly if the deadline arrives.

Protect the four signals, out-of-intent classification, conservative fallback, CLI-to-Action path, static report and measured 15-bug benchmark throughout.
