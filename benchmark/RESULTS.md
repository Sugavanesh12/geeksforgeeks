# Booking benchmark results

The booking demo baseline was 551dd6a4166662546d75993acc842b1280eb427d. Both runs used Node 24.16.0 and Playwright Chromium 160.0.8195.19.
The frozen expectations SHA-256 was d78a007febf408d8c4c1459a8f2958b4e0daa669152156bfa16f51d4fed3ae89 in both runs. All 19 patch hashes still match.

| Run | Caught / 15 | Completed misses | Incomplete bugs | False-alarm controls / 4 | Safe controls | Missed pairs | Unexpected pairs | Wall time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 12/15 | 1 | 2 | 1/4 | 3 | 3 | 4 | 670.42 s |
| 2 | 12/15 | 1 | 2 | 1/4 | 3 | 3 | 3 | 667.58 s |

Incomplete bugs remain in the denominator and are counted separately from completed misses. The clean-control false-alarm rate was 25% in both runs.

| Case | Expected pairs | Run 1 / Run 2 | Missed pairs, both runs | Unexpected flags | Cause for missed or extra evidence | Seconds, run 1 / run 2 |
| --- | --- | --- | --- | --- | --- | ---: |
| B01 Incorrect rail-fare label on review | Step 4 / visual | caught / caught | — | — | — | 36.06 / 35.78 |
| B02 Misaligned bike option | Step 3 / visual | caught / caught | — | — | — | 32.18 / 32.59 |
| B03 Global layout spacing regression | Step 2 / visual, Step 3 / visual, Step 4 / visual | caught / caught | — | — | — | 34.17 / 31.23 |
| B04 Shared total adds an unrequested surcharge | Step 1 / visual, Step 3 / visual, Step 4 / visual | caught / caught | — | Step 4 / request | The surcharge also changed the confirmation POST total from £120 to £130 on step 4. This was a real secondary effect outside the frozen expectations. | 33.15 / 33.16 |
| B05 Quote sends an extra request to the wrong API path | Step 2 / request | caught / caught | — | — | — | 30.29 / 30.15 |
| B06 Confirmation sends GET instead of POST | Step 4 / request | incomplete / incomplete | Step 4 / request | — | The head sent GET, while the step 4 flow waited for POST. The GET appears in the failure capture, which has no paired baseline checkpoint. | 40.94 / 38.95 |
| B07 Quote currency leaks into the confirmation body | Step 4 / request | caught / caught | — | — | — | 30.01 / 29.82 |
| B08 Duplicate booking confirmation request | Step 4 / request | caught / caught | — | — | — | 25.21 / 29.69 |
| B09 Console error when the review screen initializes | Step 4 / console | caught / caught | — | — | — | 33.18 / 29.65 |
| B10 Console error when the bike option is toggled | Step 3 / console | caught / caught | — | — | — | 32.56 / 29.55 |
| B11 Booking again resets the traveller count to four | Step 4 / visual | missed / missed | Step 4 / visual | Run 1 Step 3 / visual. Run 2 —. | The replay ends after confirmation and never clicks Book another trip. In run 1 the step 3 baseline captured £120 before the summary updated to £150. Both sides captured £150 in run 2. | 32.52 / 29.39 |
| B12 Traveller control loses its accessible label | Step 2 / axe | incomplete / incomplete | Step 2 / axe | — | The broken label prevented the flow from finding the traveller select. Axe recorded select-name in the failure capture, which has no paired baseline checkpoint. | 44.23 / 39.49 |
| B13 Anonymous focusable button appears on review | Step 4 / axe | caught / caught | — | Step 4 / visual | The anonymous button also changed the review layout. The extra visual flag describes a real secondary effect outside the frozen expectations. | 32.50 / 31.16 |
| B14 Book again link is hidden from assistive technology | Step 4 / axe | caught / caught | — | — | — | 33.79 / 29.70 |
| B15 Review status has an invalid ARIA live value | Step 4 / axe | caught / caught | — | — | — | 33.10 / 30.46 |
| C01 Intentional step 1 progress-label wording | — | safe / safe | — | — | — | 21.67 / 31.16 |
| C02 Intentional step 2 progress-label wording | — | safe / safe | — | — | — | 19.84 / 29.95 |
| C03 Intentional step 3 progress-label wording | — | false alarm / false alarm | — | Step 2 / visual | The step 2 flow navigates to step 3 before its final checkpoint. That screenshot contains the intended step 3 edit but is assigned to step 2. | 18.92 / 31.26 |
| C04 Intentional step 4 progress-label wording | — | safe / safe | — | — | — | 32.40 / 30.70 |

B11 was the only case whose observed, missing or unexpected pair set changed between runs. Its overall verdict stayed missed. All 19 case outcomes agreed.

Both runs selected all four routes through conservative tracing fallback. Findings still identify the individual screens and signals.

The generated tables, JSON and per-case report evidence are in the two output folders printed by the command.
