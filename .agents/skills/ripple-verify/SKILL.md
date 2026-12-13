---
name: ripple-verify
description: Runs Ripple lint, tests, build, and the planted-bug benchmark when available. Use to verify Ripple changes or report check results.
---

# Verify Ripple

1. Work from the repository root. Inspect package manifests, workspace configuration, and documented CI entry points for the current lint, test, build, and planted-bug benchmark commands and their working directories.
2. Run each confirmed check in that order. Continue with independent checks after a failure. Mark a missing check **planned**. If a check exists but a prerequisite is unavailable, mark it **blocked** and report the prerequisite. Ask before adding dependencies.
3. For each check, report the exact command and working directory when applicable, status, exit code if run, and a short summary of actual output. Report benchmark totals for caught bugs, misses, and false alarms only when the benchmark produces them. Mark the benchmark **planned** until its entry point exists.
