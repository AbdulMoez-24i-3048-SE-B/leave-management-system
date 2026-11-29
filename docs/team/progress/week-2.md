# Progress report, week 2 (23–29 Nov 2026)

## Planned vs done

| Planned (test plan §6) | Status | Evidence |
| --- | --- | --- |
| Area 1 evidence | Done 26 Nov | `evidence/area1/` |
| Area 3: use cases UC-01..UC-03 and automation | Done 27 Nov | `docs/team/use_cases/`, `tests/team/e2e/specs/use-cases/` |
| Area 3: usability, accessibility fix and rescan | Done 27 Nov | `docs/team/accessibility.md`, `accessibility_before_after.md` |
| Area 3: security, performance, recovery | Done 27 Nov | `docs/team/security.md`, `performance.md`, `tests/team/recovery/` |
| Merge all areas into `main` | Done 29 Nov (PR #2, PR #3) | GitHub |
| Use cases for Shahzad and Moez | Written and automated 29 Nov (UC-04..UC-07); run 8: 71 of 71 browser tests passed | `docs/team/use_cases/`, `docs/team/traceability.md` |
| CI gates (no escape hatches, coverage, all suites, SonarCloud) | Done 29 Nov, SonarCloud token still to configure | `.github/workflows/ci.yml` |
| Shared documents | Done 29 Nov | `docs/team/` |

## Deviations

- PR #1, the pull request meant to stay blocked, was merged into `main` by mistake on
  29 Nov. `main` had one failing unit test and 32 lines of boundary tests removed.
  Suspension criterion applied; the merge was reverted the same day and all suites rerun
  (unit 43 passed). Risk R-16 occurred.
- UC-04/UC-05 were first written against an assumed API shape (`employees` instead of
  `items`) and a dropdown that the UI does not have; they were rewritten.
- The browser tests for UC-04..UC-07 were first run on 29 Nov. Run 6 (75 of 77) and run 7
  (70 of 71) each failed an older test for a reason in the test, not the application:
  UC-01-E5 used "yesterday", which was a Saturday, and U-03 could not type dates on this
  machine's date input. Both were corrected; run 8 passed 71 of 71.

## Control actions

- Revert of the PR #1 merge; branch protection with required checks to be turned on so a
  red PR cannot be merged again (Shahzad).
- Every browser test result in the traceability matrix now comes from a recorded run only;
  hand-written "pass" rows were removed.
- Every recorded run is kept in `tests/team/e2e/reports/logs/` (runs 6, 7 and 8 on 29 Nov),
  so the corrections to UC-01-E5 and U-03 can be traced.

## GQM metrics (definitions in `gqm.md`)

| Metric | Value | Reading in context |
| --- | --- | --- |
| Defect density | Backend 17 ÷ 0.955 KLOC = **17.8 per KLOC**; frontend 12 ÷ 3.32 KLOC = **3.6 per KLOC**; overall 29 ÷ 4.27 KLOC = **6.8 per KLOC** | The backend figure rose because security review added configuration findings (SEC-04, SEC-05, SEC-08, S-01) that are not code paths. The frontend is three times larger but much less dense: its findings are mostly accessibility, found by tools in a single pass. |
| Requirements coverage | **16 of 16 (100 %)** with at least one test; 16 of 16 at API level; 16 of 16 in the browser once FR-06 is counted through UC-04/UC-05 | Coverage is complete by id; depth differs (FR-08, FR-10, FR-11, FR-12 and BR3 have no unit test because their logic sits in the routes, which the API tests cover). |
| Reopen rate | **0 %** (3 fixed: A11Y-02, A11Y-03, A11Y-05; 0 reopened) | The fixes are guarded by U-04, U-05 and the Lighthouse rerun, so a reopen would show as a failing test. The sample is small, so the number says little yet. |
