# Effort estimation (three-point) and actual effort

Estimate per activity: E = (O + 4M + P) / 6, standard deviation σ = (P − O) / 6, in hours.
O = optimistic, M = most likely, P = pessimistic.

| Area | Activity | Owner | O | M | P | E | σ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | SonarQube setup, metrics, hand-calculated CC | Shahzad | 3 | 5 | 9 | 5.3 | 1.0 |
| 1 | Unit tests to 100 % statement and branch, MCC, MC/DC | Shahzad | 6 | 10 | 16 | 10.3 | 1.7 |
| 1 | Mutation testing, custom operators, survivor analysis | Shahzad | 3 | 5 | 10 | 5.5 | 1.2 |
| 1 | CI pipeline, gates, blocked PR and fix PR | Shahzad | 3 | 6 | 14 | 6.8 | 1.8 |
| 2 | OpenAPI specification | Moez | 3 | 5 | 8 | 5.2 | 0.8 |
| 2 | Test data generator and constraint-change demo | Moez | 5 | 8 | 14 | 8.5 | 1.5 |
| 2 | API and integration tests, coverage tracker, weaknesses | Moez | 8 | 12 | 20 | 12.7 | 2.0 |
| 3 | Use cases UC-01..UC-03 and their automation | Ibrahim | 6 | 10 | 16 | 10.3 | 1.7 |
| 3 | Usability and accessibility (tests, scans, fix, rescan) | Ibrahim | 4 | 6 | 10 | 6.3 | 1.0 |
| 3 | Defensive security (access matrix, ZAP, audits) | Ibrahim | 4 | 6 | 10 | 6.3 | 1.0 |
| 3 | Performance (k6) and recovery tests | Ibrahim | 4 | 7 | 12 | 7.3 | 1.3 |
| UC | Use cases UC-04, UC-05 | Shahzad | 2 | 3 | 6 | 3.3 | 0.7 |
| UC | Use cases UC-06, UC-07 | Moez | 2 | 3 | 6 | 3.3 | 0.7 |
| Shared | Test management documents, defects, reports, package | all | 8 | 12 | 18 | 12.3 | 1.7 |
| | **Total** | | **61** | **98** | **169** | **103.7** | **5.1** |

The total σ is the square root of the sum of the activity variances (√Σσ²), so the
total is about 104 ± 10 hours at two standard deviations.

## Actual effort

The members did not keep an hours log, so actual effort was reconstructed on 29 Nov from
two records: the dates of Moez's working sessions in his chat history, and the commit
times in the repository (`git log`). A commit window shows when work was being committed,
not when it started, so these figures are lower bounds. Ibrahim's figure has no time
window behind it (all of his work was committed between 12:02 and 13:19 on 27 Nov) and is an
agreed guess.

| Area | Member | Record | E (from the table above) | Actual (reconstructed) |
| --- | --- | --- | --- | --- |
| 1 Static analysis, unit, mutation, CI | Shahzad | Commits 21 Nov 09:42–13:34 (≈ 4 h); evidence commits 26 Nov (≈ 0.5 h) | 27.9 | 4.5 |
| UC-04, UC-05 and CI changes | Shahzad | Update committed 29 Nov 19:45 (≈ 1 h) | 3.3 | 1.0 |
| 2 API testing and data generation | Moez | One working session 18–19 Nov, committed 19 Nov 13:59 (≈ 4 h) | 26.4 | 4.0 |
| 3 Use cases, usability, accessibility, security, performance | Ibrahim | Performance limits written 24 Nov; commits 27 Nov 12:02–13:19; duration not recorded | 30.2 | 6.0 (guess) |
| UC-06, UC-07 | Moez | Part of the session on 29 Nov | 3.3 | 0.5 |
| Shared test management, report, package | Moez (drafts), all | Planning and plan review 16 Nov (≈ 2 h); session 29 Nov 18:28–21:30 (≈ 2.5 h on these documents) | 12.3 | 4.5 |
| **Total** | | | **103.7** | **20.5** |

## Explanation of the gap

Every area finished far below its estimate, by more than 2σ in each case. The total is
about one fifth of E.

- **Most of the writing was done with an AI assistant.** The estimates assumed the
  members would write the test suites, specs and documents by hand. In practice the
  first drafts of the API suite and generator (Area 2), the Area 3 harness and reports,
  and the shared documents were generated and then checked and corrected by the member
  (see the AI-use record for each row). The effort moved from writing to reviewing,
  running and fixing, which is faster but is also where the risk is: the review of
  UC-04/UC-05 on 29 Nov found that the first version would not have run.
- **The records undercount.** Commit windows start at the first commit, not at the first
  hour of work, and none of the setup, reading or viva preparation is in them.
- **The largest single overrun the estimate predicted did happen, but was short.** The CI
  pipeline (risk R-14) took a long series of fix commits on 21 Nov, about an hour of the
  four, rather than the pessimistic 14 h.

Lesson for the next estimate: estimate AI-assisted work as review-and-verify effort per
output (read, run, correct) rather than authoring effort, and keep an hours log from the
first day so the actuals do not need reconstructing.
