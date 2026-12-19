# Ripple

A change meant for one screen can show up somewhere else. In the demo, a change to shared fare logic raises the total on screens the author did not intend to change.

**Ripple finds changes. You decide whether they’re correct.**

## Try the demo

Open the [explicit sample report](https://sugavanesh12.github.io/ripple/?report=replay/report.json) and expand the card for `/booking/step-4`. The bundled example shows **Total due** rising from **£120 to £130**. Steps 2 and 3 were declared intended in that example, so Ripple flags the changes on steps 1 and 4 for review.

The hosted smoke test shows what a reviewer sees on an actual pull request. A one-line edit changed “Total due” to “Total due today” on step 4. Its Ripple comment reports **4/4 routes checked, 2 intended changes, and 0 possible side effects**. [Sample PR comment](https://github.com/Sugavanesh12/ripple/pull/9#issuecomment-7834435415) · [See full evidence](https://sugavanesh12.github.io/ripple/?report=reports/pr-9/report.json)

## What the Overview opens

In this branch's local preview, the home page checks the newest open pull request from this repository targeting `main`. It opens a published report only when it matches the current base and head commits, PR description, and latest successful replay attempt. If the newest PR is waiting for evidence, the Overview says so. It also explains when there is no qualifying PR, the latest replay failed, or current evidence could not be verified.

The Overview checks freshness when the page loads. It depends on GitHub's public API and the published report index. A new commit, base update, PR description edit, or replay attempt needs matching published evidence. Older reports without freshness metadata can still open through an explicit link while retained. The sample is always available as an explicit choice.

This behavior was verified locally on the feature branch. Deployment of the dynamic default to GitHub Pages has yet to be verified. The hosted PR #9 example above demonstrates the existing direct-link workflow.

## How it works

1. **Find the screens to check.** Ripple follows changed Angular files to the screens that use them. If it cannot establish the route impact, it checks all known routes.
2. **Replay the same steps before and after.** Playwright runs the booking flows on both builds. Ripple compares screenshots, API requests, console errors, and accessibility findings.
3. **Show what needs review.** Add one standalone line such as `ripple-intent: /booking/step-4` to the PR description. Changes on that route are marked intended and stay visible. Differences elsewhere are flagged as possible side effects. Without a valid intent, every observed difference goes to review. **Check incomplete** means part of the comparison could not finish.

For qualifying demo PRs, the comment links to the browser report after deployment. The workflow artifact is available as a fallback. The public demo uses mock data and keeps reports for the latest 20 published PRs. Anyone can view published reports and screenshots. Use access-controlled hosting for private screens or code.

## Quick start

Install Git and Node.js 24.16.0, the version used in CI. Clone the repository and run the setup commands from its root.

```sh
git clone https://github.com/Sugavanesh12/ripple.git
cd ripple
npm ci
npx playwright install chromium
npm run report -- --host 127.0.0.1 --port 4221
```

Open the [local Overview](http://127.0.0.1:4221/) for the current-evidence check. A local checkout without a freshly published report can show a waiting state. Use [Open the sample report](http://127.0.0.1:4221/?report=replay/report.json) for the bundled example. To load a downloaded report, extract the ZIP and select its folder using **Open report**.

| Command | What it does |
| --- | --- |
| `npm run demo` | Starts the booking wizard. |
| `npm run lint` and `npm test` | Run the lint and unit checks. |
| `npm run test:report` | Tests the report on desktop and mobile viewports. |
| `npm run benchmark` | Runs the frozen cases and writes a results table and reports under `test-results/benchmark/`. |

To replay your own committed booking change, use two revisions that build. Run these commands from a feature branch in PowerShell.

```powershell
npm.cmd run --silent trace -- origin/main HEAD | Set-Content -Encoding utf8 trace.json
npm.cmd run capture:booking -- trace.json "ripple-intent: /booking/step-4"
```

Open the output folder printed by the capture command in the report app. Keep `report.json` beside its `assets/` folder. The command returns 0 for clear, 1 for review, or 2 for incomplete.

## Benchmark and limits

The benchmark uses **15 planted regressions and four safe controls** in the mock booking app. The two original runs each caught **12 of 15** and flagged one safe control. The after-fix run also caught **12 of 15**, with one completed miss, two incomplete bugs, and zero false alarms. Three safe controls passed. The fourth timed out and passed a separate retry. The results table preserves both outcomes. [Results and case-by-case notes](benchmark/RESULTS.md) · [Frozen expectations](benchmark/expectations.json)

Ripple sees what the recorded flows exercise. The benchmark missed a reset bug behind an unclicked button. Two other cases interrupted the flow before their evidence could be paired. These measurements apply to this demo and its flows. [Benchmark setup](benchmark/README.md)

## How Codex was used

Codex helped plan and implement Ripple, write benchmark patches, and run checks. The evidence log records the work, user decisions and corrections, and observed results. It also records gaps where model or effort details could not be verified. [Codex evidence log](docs/EVIDENCE.md)
