# Risk register

Scale: likelihood (L) and impact (I) from 1 (very low) to 5 (very high); score = L × I.
Level: **High** 10–25, **Medium** 5–9, **Low** 1–4. The level decides the technique and how
deep it goes: High risks get several techniques at more than one test level plus a
mutation or regression guard; Medium risks get one systematic technique at the level
where the risk lives; Low risks are covered by the normal suites only.

The register was written up on 29 Nov from the risks the team worked to during testing;
the last column records what testing found for each risk.

## Product risks

| Id | Risk | L | I | Score | Level | Technique and depth it drives | Owner | Linked tests and findings | Revision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-01 | Approval or submission accepts more days than the balance allows (BR1) | 2 | 5 | 10 | High | 3-point BVA per leave type at submission and approval (API), MC/DC on `validate_leave_window` and `approve_request` (unit), custom mutation operator BalanceBoundaryMutator, use cases UC-01-E3 / UC-02-E2 | Moez, Shahzad | `test_business_rules.py` BR1 cases, `test_services.py`, UC-01-E3, UC-02-E2, DEF-A3-01, WK-11 | Server holds; UI hint wrong for other years (DEF-A3-01) |
| R-02 | A request changes state twice (double approve / cancel) or into a forbidden state, counting days twice (BR3) | 2 | 5 | 10 | High | State transition testing: every allowed transition and one disallowed from each state; repeated-request tests; recovery test with failed commit and retry | Moez, Ibrahim | `test_state_transitions.py`, `tests/team/recovery/`, UC-02-E3, UC-03-E1/E2, WK-04 | WK-04 found: pending today cannot be cancelled |
| R-03 | Cancelling approved leave returns the wrong number of days | 2 | 4 | 8 | Medium | Cross-workflow read-back of `used_days` after cancel (API and browser) | Moez | `test_balance_flows_between_workflows`, UC-03-A1 | none |
| R-04 | Duplicate requests when the same submission is sent twice at the same moment | 3 | 4 | 12 | High | Repeated-request API tests, recovery test without duplicates, k6 unique-date workload (0 duplicates checked) | Moez, Ibrahim | `test_repeated_submission_is_not_duplicated`, `test_create_survives_a_failed_commit_without_duplicates`, WK-10 | Sequential repeats safe; concurrent case open (WK-10) |
| R-05 | Admin request list crashes or returns wrong rows when filters are combined | 4 | 3 | 12 | High | EP on every query parameter including combinations; generated cases from the OpenAPI spec | Moez | `test_generated_inputs.py`, WK-05, WK-03 | WK-05 confirmed (500) |
| R-06 | An employee reads or reviews another employee's data, or an admin reviews their own request (FR-10, FR-12, BR2) | 2 | 5 | 10 | High | Decision table for BR2, 401/403 on every protected endpoint, access matrix checked in the browser (13 checks) | Moez, Ibrahim | `test_access_and_auth.py`, AC-01..AC-13, UC-04-E3, WK-08 / SEC-03 | WK-08 found (deactivated token on one endpoint) |
| R-07 | A pending request is approved after its dates have passed and charged to the balance | 3 | 3 | 9 | Medium | State transition with date boundary (start = today-1, today, today+1) | Moez | `test_wk06_...`, WK-06 | confirmed (xfail) |
| R-08 | Session or token is exposed or forged (token in localStorage, missing headers, no login rate limit, default JWT secret) | 3 | 4 | 12 | High | OWASP ZAP passive scan during the workflow tests, source review of config and auth, dependency audit | Ibrahim | `docs/team/security.md`, SEC-01, SEC-02, SEC-04, SEC-05, SEC-06, SEC-07, SEC-08, S-01 | several open, none exploitable without another flaw |
| R-09 | Creating a request is too slow under normal concurrent use | 3 | 3 | 9 | Medium | k6, 1 and 5 users, two runs each, p95 limit set before running | Ibrahim | `docs/team/performance.md`, PERF-01 | W-1 missed once (994 ms) |
| R-10 | Forms and dialogs cannot be used with a keyboard or a screen reader | 4 | 3 | 12 | High | axe-core + Lighthouse before/after on each key screen, keyboard and focus tests | Ibrahim | `docs/team/accessibility.md`, U-03..U-05, A11Y-01..A11Y-06 | A11Y-02/03/05 fixed and verified |
| R-11 | Invalid input is accepted silently or answered with the wrong status code | 4 | 2 | 8 | Medium | Generated EP classes and 3-point BVA for every field and parameter, API coverage criteria at 100 % | Moez | `test_generated_inputs.py`, `api_coverage.md`, WK-01, WK-02, WK-07, WK-09, WK-12 | five Minor/Trivial findings |
| R-12 | A screen shows figures that differ from the stored records (balance year, directory filters) | 3 | 3 | 9 | Medium | Use case tests that read the postcondition back from the API after every UI action | Ibrahim, Shahzad, Moez | UC-01..UC-07, DEF-A3-01, WK-13 | two found |

## Project risks

| Id | Risk | L | I | Score | Level | Response | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-13 | A member is unavailable before submission or the viva | 2 | 4 | 8 | Medium | One handoff file per area (`tests/team/handoff/`); shared documents in the repository so anyone can continue | all | Not occurred |
| R-14 | CI and SonarQube setup takes longer than planned | 4 | 3 | 12 | High | Start CI in week 1; run SonarQube locally first; keep the pipeline small until it is green | Shahzad | **Occurred**: the SQLAlchemy C-extension crash with pytest-cov on Linux took a long series of CI fix commits on 21 Nov (see `git log`); handled by switching to `coverage run`. SonarCloud token setup still open |
| R-15 | A tool does not run on Windows (mutmut, k6, ZAP) | 3 | 3 | 9 | Medium | Run mutmut in the Linux CI runner; ZAP in Docker; k6 via winget | Shahzad, Ibrahim | Handled: mutmut runs in the Linux CI runner, ZAP in Docker, k6 installed with winget (`docs/team/performance.md`) |
| R-16 | Merging the three areas breaks `main` | 3 | 4 | 12 | High | Required status checks on `main`, PRs only, rerun all suites after each merge | all | **Occurred** 29 Nov: the intentionally failing PR #1 was merged; reverted the same day and all suites rerun |

## 5 × 5 matrix

Rows are likelihood, columns impact. Cells list the risk ids.

| L \ I | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| **5** | | | | | |
| **4** | | R-11 | R-05, R-10, R-14 | | |
| **3** | | | R-07, R-09, R-12, R-15 | R-04, R-08, R-16 | |
| **2** | | | | R-03, R-13 | R-01, R-02, R-06 |
| **1** | | | | | |

Highest product risks: R-04, R-05, R-08, R-10 (12) and R-01, R-02, R-06 (10). The exit
criteria EC-2 and EC-1 in the test plan are tied to R-01 / R-02 and R-05 / R-06 / R-11.

## Findings mapped to risks

| Finding | Risk | Finding | Risk |
| --- | --- | --- | --- |
| WK-01 | R-11 | DEF-A3-01 | R-01, R-12 |
| WK-02 | R-11 | A11Y-01..A11Y-06 | R-10 |
| WK-03 | R-05 | SEC-01, SEC-02, SEC-04, SEC-05, SEC-07, SEC-08 | R-08 |
| WK-04 | R-02 | SEC-03 (= WK-08) | R-06 |
| WK-05 | R-05 | SEC-06 | R-08 |
| WK-06 | R-07 | PERF-01 | R-09 |
| WK-07 | R-11 | S-01 (SonarQube CSRF) | R-08 |
| WK-08 | R-06 | WK-13 | R-12 |
| WK-09 | R-11 | WK-11 | R-01 |
| WK-10 | R-04 | WK-12 | R-11 |
