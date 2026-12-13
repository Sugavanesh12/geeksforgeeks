# B07 · Quote currency leaks into confirmation

The quote request should include `currency: "GBP"`. The planted change adds the field to the shared booking payload, so the confirmation request also sends it. The fix moves the currency field to the quote call site.

| Comparison against the clean booking revision | Step 2 `POST /api/quote` | Step 4 `POST /api/confirm` |
| --- | --- | --- |
| Planted revision | Adds GBP, intended | Adds GBP, possible side effect |
| Fixed revision | Adds GBP, intended | Original request body |

Use `ripple-intent: /booking/step-2` for both comparisons. The expected unintended pair for the planted revision is `/booking/step-4` + `request`. The fixed revision should have zero unexpected pairs. The screenshot can stay identical because the mock response is fixed.

After committing a clean baseline, create a local experiment branch. Apply `git apply --unidiff-zero benchmark/B07-request-body/plant.patch` and commit the planted change. Apply `git apply --unidiff-zero benchmark/B07-request-body/fix.patch` and commit the fix. Keep the clean SHA and both experiment SHAs for the replay.

Run the step 4 flow on each revision. Its existing request-body assertion should pass on the clean revision, fail on the planted revision and pass on the fixed revision. Inspect the step 2 quote request or add the currency assertion alongside the intended change. When Ripple is available, compare clean → planted and clean → fixed with step 2 intent. Comparing planted → fixed shows the corrective change on step 4, so use step 4 intent for that comparison.
