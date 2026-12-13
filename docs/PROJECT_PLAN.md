# Ripple project plan

## Problem

An Angular developer changes a shared service to fix one screen, and another screen that uses it silently breaks. A code diff shows the changed lines. Testing every screen by hand is slow, so QA or customers often find side effects late.

## Solution

Ripple shows which screens a change affected before merge. Core detection is deterministic.

1. Trace changed files through imports, injected services, component templates, and lazy routes to affected screens. If Ripple cannot trace a change, run every screen and say so.
2. Run the same Playwright click flow on each affected route in the old and new builds.
3. Compare screenshots, API requests, console errors, and accessibility violations.
4. Report intended changes and flag changes outside the stated intent as possible side effects. Declare intent in the PR description, for example `ripple-intent: /booking/step-2`.

## Planned scope

- Angular Material demo with a four-step booking wizard, shared state service, and mock data.
- Route tracing, CLI, report website, and GitHub Action.
- Tests and a 15-planted-bug benchmark that tracks catches, misses, and false alarms.

Out of scope are other frameworks, automatic fixes, logins, accounts, databases, backends, and employer code, screens, or data.

## Planned pull request workflow

GitHub Actions runs Ripple when an origin PR opens or updates. It checks out main and the PR branch, uses Git diff to find changed files, traces and runs both builds, and posts a summary comment with the full report attached.

Enable GitHub Actions and commit the planned `.github/workflows/ripple.yml` to main once. Define one Playwright flow per screen, and add the intent line to each PR. Use branches in the same repository so the workflow can post comments. Fork PRs receive a read-only token in the planned workflow.

## Planned screens

| Screen | What the reviewer learns |
| --- | --- |
| Overview | Verdict, screens checked, and possible side effects |
| Impact map | Changed file to service to component to route |
| Screen comparison | Before and after with a slider and highlighted differences |
| API and console | New, missing, or changed requests and errors |
| Benchmark | Planted bugs caught, missed, and false alarms |
| Demo wizard | Four booking steps exercised by Ripple |

Use the `#4338CA` to `#7E22CE` gradient with white text only in the header and verdict card. Use `#0B1020` with `#E8EAF6` in dark mode and `#F8FAFC` with `#0F172A` in light mode. Use white status text on `#15803D` for pass, `#B45309` for possible side effects, and `#B91C1C` for errors.

Show whether the change is safe to merge first. Load a sample report by default. Give each status an icon and text, and each empty or error state a next action. Target WCAG 2.2 AA with keyboard navigation, visible focus, readable contrast, reduced motion, and mobile layouts.
