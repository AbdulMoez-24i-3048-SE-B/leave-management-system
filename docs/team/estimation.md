# Effort estimation (three-point) and actual effort

Estimate per activity: E = (O + 4M + P) / 6, standard deviation σ = (P − O) / 6, in hours.
O = optimistic, M = most likely, P = pessimistic.

| Area | Activity | Owner | O | M | P | E | σ | Actual | Difference (Actual − E) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | SonarQube setup, metrics, hand-calculated CC | Shahzad | 3 | 5 | 9 | 5.3 | 1.0 | _to fill_ | |
| 1 | Unit tests to 100 % statement and branch, MCC, MC/DC | Shahzad | 6 | 10 | 16 | 10.3 | 1.7 | _to fill_ | |
| 1 | Mutation testing, custom operators, survivor analysis | Shahzad | 3 | 5 | 10 | 5.5 | 1.2 | _to fill_ | |
| 1 | CI pipeline, gates, blocked PR and fix PR | Shahzad | 3 | 6 | 14 | 6.8 | 1.8 | _to fill_ | |
| 2 | OpenAPI specification | Moez | 3 | 5 | 8 | 5.2 | 0.8 | _to fill_ | |
| 2 | Test data generator and constraint-change demo | Moez | 5 | 8 | 14 | 8.5 | 1.5 | _to fill_ | |
| 2 | API and integration tests, coverage tracker, weaknesses | Moez | 8 | 12 | 20 | 12.7 | 2.0 | _to fill_ | |
| 3 | Use cases UC-01..UC-03 and their automation | Ibrahim | 6 | 10 | 16 | 10.3 | 1.7 | _to fill_ | |
| 3 | Usability and accessibility (tests, scans, fix, rescan) | Ibrahim | 4 | 6 | 10 | 6.3 | 1.0 | _to fill_ | |
| 3 | Defensive security (access matrix, ZAP, audits) | Ibrahim | 4 | 6 | 10 | 6.3 | 1.0 | _to fill_ | |
| 3 | Performance (k6) and recovery tests | Ibrahim | 4 | 7 | 12 | 7.3 | 1.3 | _to fill_ | |
| UC | Use cases UC-04, UC-05 | Shahzad | 2 | 3 | 6 | 3.3 | 0.7 | _to fill_ | |
| UC | Use cases UC-06, UC-07 | Moez | 2 | 3 | 6 | 3.3 | 0.7 | _to fill_ | |
| Shared | Test management documents, defects, reports, package | all | 8 | 12 | 18 | 12.3 | 1.7 | _to fill_ | |
| | **Total** | | **61** | **98** | **169** | **103.7** | **5.1** | _to fill_ | |

The total σ is the square root of the sum of the activity variances (√Σσ²), so the
total is about 104 ± 10 hours at two standard deviations.

## Actual effort and explanation of gaps

Each member fills the **Actual** column from their own hours log, then writes one line
for every activity where |Actual − E| > 2σ: what made it bigger or smaller.

Gaps already known from the commit history, to be confirmed with the hours:

- CI pipeline (Area 1): the SQLAlchemy C-extension crash with pytest-cov on Linux
  produced a long series of fix commits on 21 Nov; expect this activity above E (risk R-14).
- Use cases UC-04/UC-05: the first version had to be rewritten on 29 Nov so that it
  matched the API response shape and the UI controls.
