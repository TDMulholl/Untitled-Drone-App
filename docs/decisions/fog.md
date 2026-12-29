# Fog note

**Decision:** keep "Likely", remove "Possible".

The rule was set before the check: keep "Likely" with at least 100 such hours and fog reported in half of them, and keep "Possible" with fog in at least one in five.

One year (2024) of Open-Meteo past forecasts, compared with the regular hourly airport reports in NOAA's Global Hourly archive:

| Airport | Hours compared | Hours with fog | "Likely" right | "Possible" right | No warning, but fog |
| --- | --- | --- | --- | --- | --- |
| Ottawa | 8,420 | 59 | 46 of 102 (45%) | 3 of 1,217 (0%) | 10 (17% of fog) |
| Halifax | 8,456 | 524 | 178 of 268 (66%) | 23 of 893 (3%) | 323 (62% of fog) |
| St. John's | 8,403 | 810 | 81 of 176 (46%) | 60 of 538 (11%) | 669 (83% of fog) |
| Calgary | 8,392 | 74 | 31 of 71 (44%) | 9 of 377 (2%) | 34 (46% of fog) |
| Vancouver | 8,400 | 47 | 38 of 57 (67%) | 8 of 2,338 (0%) | 1 (2% of fog) |
| **All** | 42,071 | 1,514 | 374 of 674 (55%) | 103 of 5,363 (2%) | 1,037 (68% of fog) |

## What it means

- "Likely" is right about half of the time.
- No note doesn't mean no fog. Sea fog on the Atlantic coast often comes with more wind than the rule allows. The note in the app says so, and the visibility limit still applies.
- The past forecasts are made of the first hours of each forecast, so a forecast for next week is less reliable than this.

`tools/fogCheck.ts` repeats the check for "Likely".
