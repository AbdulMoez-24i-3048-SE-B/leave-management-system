# Project and group

## Repository

| Item | Value |
| --- | --- |
| Course | SE3002 Software Quality Engineering, Fall 2026 |
| Section | BSE-5B |
| Repository | <https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system> |
| Upstream | <https://github.com/Vardhan32/leave-management-system> (MIT) |
| Baseline commit | `b002faa4b46ba2090489c200c61787551591c70d` (tag `baseline`) |
| Report built from | commit `60c9b30` |

## Area ownership

| Member | Roll number | Owns |
| --- | --- | --- |
| Abdul Moez | 24I-3048 | Area 2: API testing and data generation; use cases UC-06, UC-07; shared documents |
| Shahzad Ahmad | 24I-3090 | Area 1: static analysis, white-box, mutation, CI; use cases UC-04, UC-05 |
| Ibrahim Ahmed | 24I-3093 | Area 3: use cases UC-01..UC-03, usability, accessibility, security, performance |

Test management documents are shared by all three members.


# System and scope

*Source: `docs/team/scope.md`*

## System and test scope

### 1. System under test

| Item | Value |
| --- | --- |
| System | LeaveDesk, an employee leave management MIS |
| Upstream | https://github.com/Vardhan32/leave-management-system |
| Licence | MIT (`LICENSE`) |
| Baseline commit | `b002faa4b46ba2090489c200c61787551591c70d` (tag `baseline`) |
| Group repository | https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system |
| Stack | Flask 3.1, Flask-SQLAlchemy 3.1, Flask-JWT-Extended (Python 3.12); React 18 + Vite 6; SQLite for local runs and tests (MySQL 8 schema in `backend/schema.sql`) |
| Module under test | Leave requests: apply, review (approve / reject), cancel, and the balances they change |

Why it fits the brief: a browser interface (React SPA), an HTTP API for both workflows
(`/api/leave-requests`, `/api/leave-requests/{id}/review`), persistent storage (SQLAlchemy,
SQLite file `backend/leave.db`), and the full source is available under MIT. Upstream tests
(`backend/tests/`) earn no marks; all team tests are under `tests/team/`.

### 2. Workflows

| | Starting condition | User action | Expected outcome |
| --- | --- | --- | --- |
| W1 Apply for leave | Employee signed in, 12 casual days left, no overlapping request | Submits Casual leave Mon–Wed next March with a reason of 10+ characters | 201; request stored as `pending` with `days = 3`; balance unchanged |
| W2 Review leave | Admin signed in, the W1 request is pending | Approves it (or rejects it with a note) | 200; status `approved` and `used_days` grows by 3 (reject: status `rejected`, balance unchanged) |
| Cancel (part of W1/W2 state model) | Employee signed in, own request pending or approved and not started | Cancels it | Status `cancelled`; approved days are returned to the balance |

#### Shared records

| Record | W1 Apply | W2 Review | Cancel |
| --- | --- | --- | --- |
| `LeaveBalance.used_days` | reads (remaining balance limits the request, BR1) | writes (+days on approval) | writes (-days when an approved request is cancelled) |
| `LeaveRequest.status` | creates `pending`; reads others for the overlap rule (BR4) | changes `pending` → `approved` / `rejected` | changes `pending` / `approved` → `cancelled` |

### 3. Requirements, business rules and roles

Ids are defined once in `tests/team/api/support/requirements.py`; every test is tagged with them.

| Id | Requirement | Workflow | Basis |
| --- | --- | --- | --- |
| FR-01 | Employee submits a leave request (type, start, end, reason); it is stored as pending with its working-day count. | W1 | README "Features"; `api/leaves.py` `create_leave_request` |
| FR-02 | Submitted fields are validated (type exists, ISO dates, reason 10–500 characters); field errors come back as 422. | W1 | `utils.py` `Validator`; `api/leaves.py` |
| FR-03 | Requests that start in the past, end before they start, span two years or contain no weekday are rejected. | W1 | README "Validation for past dates, reversed ranges, cross-year requests"; `services.validate_leave_window` |
| FR-04 | A request may not overlap the employee's own pending or approved request. | W1 | README "overlapping leave"; `services.overlapping_request` |
| FR-05 | A request may not exceed the remaining balance of its leave type. | W1 | README "insufficient balance"; `services.validate_leave_window` |
| FR-06 | Employees can read their own balances and requests, with filters and pagination. | W1/W2 | README "Search, filters, and pagination"; `GET /api/leave-balances`, `GET /api/leave-requests` |
| FR-07 | An admin approves a pending request; used days grow by the request's days; reviewer, time and note are stored. | W2 | README "Approval queue"; `services.approve_request` |
| FR-08 | An admin rejects a pending request with a required note; the balance does not change. | W2 | README "Rejections require a note" |
| FR-09 | Approval re-checks the balance and refuses the request if too few days remain. | W2 | `services.approve_request` |
| FR-10 | Only admins review; an admin cannot review their own request; only pending requests can be reviewed. | W2 | `api/leaves.py` `review_leave_request` |
| FR-11 | An employee cancels their own pending request, or an approved request that has not started; approved days are returned. | Cancel | README "Employees can cancel pending or upcoming approved leave" |
| FR-12 | Every leave endpoint needs a valid token, and employees only see their own records. | all | README "JWT authentication with employee and admin roles" |

| Rule | Kind (brief) | Statement |
| --- | --- | --- |
| BR1 | Boundary / limit | Working days requested ≤ remaining balance (Casual 12, Sick 10, Earned 15 per year), checked at submission and again at approval. |
| BR2 | Decision with ≥ 2 Boolean conditions | A review is allowed only if the reviewer is an admin **and** the request is pending **and** the reviewer is not the requester; a rejection also needs a note. |
| BR3 | Change of state | `pending` → `approved` \| `rejected` \| `cancelled`; `approved` → `cancelled` only before the start date; `rejected` and `cancelled` are final. |
| BR4 | Constraint | A new request may not overlap the same employee's pending or approved request. |

| Role | Can | Cannot |
| --- | --- | --- |
| Employee | Apply, read and cancel own requests, read own balances, see own dashboard | Review any request, read others' requests or balances, open `/approvals`, `/team` |
| Admin | Everything an employee can for their own leave, plus review others' requests, read all requests and balances, team directory, company dashboard | Review their own request |

Full access matrix: `docs/team/access_matrix.md`.

### 4. Test basis and assumptions

The expected behaviour comes from the upstream README and the source at the baseline
commit. Where both are silent we wrote an assumption, and the test that depends on it
names it:

| Id | Assumption | Used by |
| --- | --- | --- |
| AS-1 | A pending request whose dates have already passed should not be approvable (it should be closed). | WK-06, `test_wk06_...` |
| AS-2 | A pending request starting today is still "pending" in the README's sense and can be cancelled. | WK-04, `test_wk04_...` |
| AS-3 | A balance year outside a sensible range (before joining, far future) is an input error, and a GET should not create rows. | WK-01 |
| AS-4 | Search text is literal; `%` and `_` should not act as wildcards. | WK-03 |
| AS-5 | The balance shown in a dialog should be for the year of the dates being requested, as the server checks it. | DEF-A3-01 |
| AS-6 | An employee without a department belongs under "Unassigned" in the team directory. | WK-13 |

### 5. Install, start, seed, reset

Windows PowerShell from the repository root (macOS/Linux: `source backend/.venv/bin/activate`).

```powershell
# install (once)
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt -r ..\tests\team\api\requirements.txt
cd ..\frontend; npm install
cd ..\tests\team\e2e; npm install; npx playwright install chromium

# create and seed the database
cd ..\..\..\backend
flask --app run:app init-db
flask --app run:app seed-db

# start (two terminals)
python run.py                     # API on http://localhost:5001
cd ..\frontend; npm run dev       # UI on http://localhost:5173

# reset to the seeded baseline between recorded runs (API may stay running)
backend\.venv\Scripts\python tests\team\scripts\reset_db.py
```

The unit, API, recovery and security pytest suites build their own in-memory database,
so they need no seed or reset. The browser, ZAP and k6 runs use the seeded file; reset
before each recorded run. Seed dates are relative to the day it is run.

### 6. Area ownership

| Area | Owner | Main evidence |
| --- | --- | --- |
| 1 Static analysis, white-box, mutation, CI | Shahzad | `docs/static_analysis.md`, `docs/whitebox_unit_testing.md`, `docs/mutation_analysis.md`, `docs/ci_pipeline.md`, `tests/team/area1/` |
| 2 API testing and data generation | Moez | `tests/team/api/`, `tests/team/api/reports/` |
| 3 Use cases, usability, accessibility, security, performance | Ibrahim | `docs/team/` (Area 3 files), `tests/team/e2e/`, `tests/team/perf/`, `tests/team/recovery/`, `tests/team/security/` |
| Use cases (two per member) | Ibrahim UC-01..03 (three), Shahzad UC-04, UC-05, Moez UC-06, UC-07 | `docs/team/use_cases/` |
| Test management (shared) | all three; drafted by Moez | this folder |


# Test plan

*Source: `docs/team/test_plan.md`*

## Test plan

| | |
| --- | --- |
| System | LeaveDesk at baseline `b002faa` (see `docs/team/scope.md`) |
| Version of this plan | 1.1, 29 Nov 2026 (change log at the end) |
| Authors | Moez (draft), Shahzad, Ibrahim (review) |

### 1. Scope

**In scope**: the leave-request module: W1 Apply, W2 Review, Cancel, and the screens and
endpoints that read the shared records (balances, dashboards, team directory, register).
Server-side business logic in `backend/app/services.py` and `models.LeaveBalance`;
the ten operations in `tests/team/api/spec/openapi.yaml`; the React screens `/login`,
`/register`, `/`, `/leave`, `/approvals`, `/team`.

**Out of scope**: the MySQL deployment path (tests use SQLite), email or notifications
(none exist), the upstream test suite (`backend/tests/`), production hosting, browsers
other than Chromium, mobile layouts, load beyond five users.

### 2. Approach by risk level

Risks and their scores: `docs/team/risk_register.md`.

| Level | Depth | Techniques |
| --- | --- | --- |
| High (R-01, R-02, R-04, R-05, R-06, R-08, R-10) | Two or more test levels, a systematic technique at each, and a regression guard (mutation operator, CI gate or expected-failure test) | BVA (3-point), decision tables, state transition, MC/DC, custom mutation operators, access matrix, ZAP passive scan, axe + Lighthouse, keyboard tests |
| Medium (R-03, R-07, R-09, R-11, R-12) | One systematic technique at the level where the risk lives, with a read-back of the stored record | EP and BVA from the generator, cross-workflow read-backs, use case tests, k6 |
| Low | Covered by the normal suites | - |

Test levels:

| Level | Tool | Where | Goal |
| --- | --- | --- | --- |
| Unit (white box) | pytest, coverage.py, mutmut | `tests/team/area1/` | 100 % statement and branch coverage of `services.py`, MCC + MC/DC on `validate_leave_window`, mutation score 100 % |
| API and integration | pytest + Flask test client, own generator | `tests/team/api/` | EP + 3-point BVA on every input, all API coverage criteria 100 %, rule rejections, invalid transitions, repeated requests, read-back of shared records |
| Browser end to end | Playwright (Chromium) | `tests/team/e2e/` | Two use cases per member (seven in total), every main, alternative and exception flow automated with postcondition checks |
| Usability and accessibility | Playwright, @axe-core/playwright, Lighthouse | `tests/team/e2e/specs/usability`, `accessibility` | Task tests, keyboard order, before/after scans of one fixed screen |
| Security | Playwright, OWASP ZAP (passive), pip-audit, npm audit | `tests/team/e2e/specs/security`, `tests/team/security/` | Access decisions, passive findings, dependency audit |
| Performance and recovery | k6 OSS, pytest | `tests/team/perf/`, `tests/team/recovery/` | p95 and failure rate against limits set beforehand; persisted state after a failed write |

### 3. Roles

| Member | Role |
| --- | --- |
| Shahzad | Area 1 owner (static analysis, unit, mutation, CI); use cases UC-04, UC-05 |
| Moez | Area 2 owner (API tests, OpenAPI spec, generator); use cases UC-06, UC-07; test manager for the shared documents; repository owner (merges PRs) |
| Ibrahim | Area 3 owner (use cases UC-01..UC-03, usability, accessibility, security, performance, recovery) |

### 4. Environment

| Item | Version |
| --- | --- |
| OS | Windows 10 Pro (members' laptops); Ubuntu (GitHub Actions `ubuntu-latest`) |
| Python | 3.12 locally, 3.11 in CI (see `docs/ci_pipeline.md` for why) |
| Node | 20 in CI, 22 locally |
| Flask / SQLAlchemy | 3.1.x / 2.x |
| pytest / coverage.py / mutmut | 9.x / 7.x / 2.5.1 |
| Playwright / axe-core / Lighthouse | 1.65.1 / 4.14.0 / 12.8.2 |
| OWASP ZAP | 2.17.0 (Docker) |
| k6 | 2.4.0 |
| SonarQube | Community 26.11 locally; SonarCloud in CI |

### 5. Test data

- Synthetic only. Seed: 10 users (1 admin, 9 employees in 6 departments), balances and
  28 requests with dates relative to the day of seeding (`flask --app run:app seed-db`).
- API test data: `tests/team/api/generated/cases.json`, produced by
  `tests/team/api/generator/generate_cases.py` from the OpenAPI spec; date tokens such as
  `{today-1}` are resolved at run time.
- Browser tests use dates in reserved "slots" next year (`support/dates.ts`) so they never
  meet the seed; tests that must use the current year look up a free weekday at run time.
- Accounts: `demo@leavedesk.in` / `demo1234`, `rohan.iyer@leavedesk.in` / `demo1234`,
  `admin@leavedesk.in` / `admin1234`. UC-07 registers new `@example.test` users each run.

### 6. Schedule

| Dates | Milestone | Owner |
| --- | --- | --- |
| 16–19 Nov | Repository, baseline, workflows, requirements; Area 2 spec, generator and API suite | Moez |
| 19–21 Nov | SonarQube, unit tests, mutation, CI pipeline; blocked PR and fix PR | Shahzad |
| 22–27 Nov | Use cases, Playwright, usability, accessibility, security, performance, recovery | Ibrahim |
| 26 Nov | Area 1 evidence | Shahzad |
| 29 Nov | Merge all areas, remaining use cases, shared documents, completion report, package | all |
| Viva | Rerun of selected tests, live task | all |

### 7. Criteria

**Entry**: the baseline runs locally from the documented commands; the seed loads; the
requirement ids are agreed; each suite has at least one passing test in CI or locally.

**Exit (release criteria)**. All three are measurable and two are tied to the highest risks.

| Id | Criterion | Target | Tied to | Measured by |
| --- | --- | --- | --- | --- |
| EC-1 | API coverage | 100 % on every API coverage criterion, including status codes (37 of 37) | R-05, R-06, R-11 | `tests/team/api/reports/api_coverage.md` |
| EC-2 | No open defect of severity Major or above on BR1 or BR3 | 0 | R-01, R-02 (highest product risks on the shared records) | `docs/team/defects.md` |
| EC-3 | Performance of `POST /api/leave-requests` | p95 ≤ 500 ms with 1 user and ≤ 1000 ms with 5 users, < 1 % unexpected failures, in every run | R-09 | `docs/team/performance.md` |

Supporting criteria (reported, not release-blocking): 100 % statement and branch coverage
of `services.py`; mutation score 100 %; 100 % requirements coverage
(`docs/team/traceability.md`); every browser flow passing in the last recorded run.

**Suspension**: stop the affected level when the application does not start from the
documented commands, the seed fails, more than 20 % of a suite fails for one cause, or
the CI pipeline is red on `main`.

**Resumption**: the cause is fixed or reverted on `main`, the database is reset to the
seed, and the suspended suite is rerun from the start.

### 8. Risks to the plan

Project risks R-13..R-16 in `docs/team/risk_register.md`.

### 9. Change log

| Date | Change |
| --- | --- |
| 19 Nov | 1.0: workflows, requirement ids and Area 2 approach (recorded in `tests/team/api/README.md`) |
| 29 Nov | 1.1: written up as one document; use cases raised to seven (UC-06, UC-07 added for Moez); EC-1..EC-3 fixed as release criteria; suspension applied once (PR #1 merged by mistake, `main` red, reverted the same day) |


# Estimation

*Source: `docs/team/estimation.md`*

## Effort estimation (three-point) and actual effort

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

### Actual effort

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

### Explanation of the gap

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


# Risk register and exit criteria

*Source: `docs/team/risk_register.md`*

## Risk register

Scale: likelihood (L) and impact (I) from 1 (very low) to 5 (very high); score = L × I.
Level: **High** 10–25, **Medium** 5–9, **Low** 1–4. The level decides the technique and how
deep it goes: High risks get several techniques at more than one test level plus a
mutation or regression guard; Medium risks get one systematic technique at the level
where the risk lives; Low risks are covered by the normal suites only.

The register was written up on 29 Nov from the risks the team worked to during testing;
the last column records what testing found for each risk.

### Product risks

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

### Project risks

| Id | Risk | L | I | Score | Level | Response | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-13 | A member is unavailable before submission or the viva | 2 | 4 | 8 | Medium | One handoff file per area (`tests/team/handoff/`); shared documents in the repository so anyone can continue | all | Not occurred |
| R-14 | CI and SonarQube setup takes longer than planned | 4 | 3 | 12 | High | Start CI in week 1; run SonarQube locally first; keep the pipeline small until it is green | Shahzad | **Occurred**: the SQLAlchemy C-extension crash with pytest-cov on Linux took a long series of CI fix commits on 21 Nov (see `git log`); handled by switching to `coverage run`. SonarCloud token setup still open |
| R-15 | A tool does not run on Windows (mutmut, k6, ZAP) | 3 | 3 | 9 | Medium | Run mutmut in the Linux CI runner; ZAP in Docker; k6 via winget | Shahzad, Ibrahim | Handled: mutmut runs in the Linux CI runner, ZAP in Docker, k6 installed with winget (`docs/team/performance.md`) |
| R-16 | Merging the three areas breaks `main` | 3 | 4 | 12 | High | Required status checks on `main`, PRs only, rerun all suites after each merge | all | **Occurred** 29 Nov: the intentionally failing PR #1 was merged; reverted the same day and all suites rerun |

### 5 × 5 matrix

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

### Findings mapped to risks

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


# Traceability

*Source: `docs/team/traceability.md`*

## Traceability matrix

Generated by `tests/team/scripts/build_traceability.py`; do not edit by hand.
Requirement ids: `tests/team/api/support/requirements.py`. API counts come from the last
API run (`tests/team/api/reports/test_traceability.csv`); browser results come from the last
recorded Playwright run (`tests/team/e2e/reports/e2e_traceability.csv`).

| Id | Requirement | Unit tests | API tests (as expected / total) | Browser tests | Other | Covered |
| --- | --- | --- | --- | --- | --- | --- |
| FR-01 | Employee submits a leave request (type, start, end, reason); it is ... | 8 | 43 / 43 | U-01, U-03, U-04, U-05, UC-01-M1, UC-01-A1, UC-01-A2, UC-01-A3, UC-05-A3, UC-06-A1 | recovery: create survives a failed commit | yes |
| FR-02 | Submitted fields are validated (type exists, ISO dates, reason 10-5... | 11 | 44 / 44 | UC-01-M1, UC-01-E2 | - | yes |
| FR-03 | Requests that start in the past, end before they start, span two ye... | 19 | 6 / 6 | UC-01-E1, UC-01-E5 | - | yes |
| FR-04 | A request may not overlap the employee's own pending or approved re... | 19 | 9 / 9 | UC-01-E4 | - | yes |
| FR-05 | A request may not exceed the remaining balance of its leave type. | 19 | 20 / 20 | U-01, UC-01-E3, UC-01-D1 | - | yes |
| FR-06 | Employees can read their own balances and requests, with filters an... | 10 | 57 / 57 | UC-04-M1, UC-04-A1, UC-04-A2, UC-04-A3, UC-04-E2, UC-05-M1, UC-05-A1, UC-05-A2, UC-05-A3, UC-05-E1, UC-05-E2, UC-05-E3, UC-07-M1, UC-07-A1 | - | yes |
| FR-07 | An admin approves a pending request; used days grow by the request'... | 6 | 49 / 49 | AC-04, U-02, UC-02-M1, UC-02-A1, UC-02-A3, UC-04-A2, UC-04-A3, UC-06-A2 | recovery: approval survives a failed commit; recovery: failed commit reported as 500 | yes |
| FR-08 | An admin rejects a pending request with a required note; the balanc... | 0 | 48 / 48 | UC-02-A2, UC-02-E1 | - | yes |
| FR-09 | Approval re-checks the balance and refuses the request if too few d... | 6 | 20 / 20 | UC-02-E2, UC-02-D1 | - | yes |
| FR-10 | Only admins review, an admin cannot review their own request, and o... | 0 | 33 / 33 | AC-01, AC-02, AC-03, AC-05, AC-10, AC-13, UC-02-E3, UC-02-E4, UC-06-M1, UC-06-A1, UC-06-A2, UC-06-A3, UC-06-E1, UC-06-E2, UC-06-E3 | - | yes |
| FR-11 | An employee cancels their own pending request or approved request t... | 0 | 34 / 34 | AC-07, AC-08, UC-03-M1, UC-03-A1, UC-03-A2, UC-03-E1, UC-03-E2 | - | yes |
| FR-12 | Every leave endpoint needs a valid token, and employees only see th... | 0 | 40 / 40 | AC-06, AC-08, AC-09, AC-11, AC-12, UC-04-E1, UC-04-E3, UC-06-E3, UC-07-M1, UC-07-A1, UC-07-A2, UC-07-E1, UC-07-E2, UC-07-E3 | security: deactivated token (3 tests + WK-08 xfail) | yes |
| BR1 | Boundary: working days requested <= remaining balance (Casual 12, S... | 25 | 19 / 19 | U-01, UC-01-M1, UC-01-A2, UC-01-E3, UC-02-E2, UC-04-A2, UC-07-M1 | - | yes |
| BR2 | Decision: a review is allowed only if the reviewer is an admin AND ... | 6 | 13 / 13 | AC-03, AC-04, AC-05, UC-02-M1, UC-02-E1, UC-02-E4 | - | yes |
| BR3 | State change: pending -> approved \| rejected \| cancelled; approved ... | 0 | 33 / 33 | UC-02-M1, UC-02-A2, UC-02-E3, UC-03-M1, UC-03-A1, UC-03-E1, UC-03-E2 | recovery: a second retry cannot double count | yes |
| BR4 | No overlap: a new request may not overlap the same employee's pendi... | 19 | 9 / 9 | UC-01-E4 | - | yes |

**Requirements coverage: 16 of 16 (100 %).**

Browser tests in the specs that have no result in the last recorded run: none.
Run `npm test` in `tests/team/e2e`, then `node scripts/render-reports.mjs`, then this script again.

*Source: `docs/team/area3_traceability.md`*

## Area 3 traceability (browser tests to requirements)

Generated from tests/team/e2e/reports/e2e_traceability.csv (tags on each Playwright test) and tests/team/api/support/requirements.py.
Requirement text is shortened; ids follow the shared test basis. Area 2 covers the same ids at API level.

| Requirement | Browser tests (flow ids) | Count |
| --- | --- | --- |
| FR-01 - Employee submits a leave request (type, start, end, reason); it is sto... | UC-01-M1, UC-01-A1, UC-01-A2, UC-01-A3, U-01, U-03, U-04, U-05 | 8 |
| FR-02 - Submitted fields are validated (type exists, ISO dates, reason 10-500 ... | UC-01-M1, UC-01-E2 | 2 |
| FR-03 - Requests that start in the past, end before they start, span two years... | UC-01-E1, UC-01-E5 | 2 |
| FR-04 - A request may not overlap the employee's own pending or approved reque... | UC-01-E4 | 1 |
| FR-05 - A request may not exceed the remaining balance of its leave type. | UC-01-E3, UC-01-D1, U-01 | 3 |
| FR-06 - Employees can read their own balances and requests, with filters and p... | - | 0 |
| FR-07 - An admin approves a pending request; used days grow by the request's d... | UC-02-M1, UC-02-A1, UC-02-A3, U-02, AC-04 | 5 |
| FR-08 - An admin rejects a pending request with a required note; the balance d... | UC-02-A2, UC-02-E1 | 2 |
| FR-09 - Approval re-checks the balance and refuses the request if too few days... | UC-02-E2, UC-02-D1 | 2 |
| FR-10 - Only admins review, an admin cannot review their own request, and only... | UC-02-E3, UC-02-E4, AC-01, AC-02, AC-03, AC-05, AC-10, AC-13 | 8 |
| FR-11 - An employee cancels their own pending request or approved request that... | UC-03-M1, UC-03-A1, UC-03-A2, UC-03-E1, UC-03-E2, AC-07, AC-08 | 7 |
| FR-12 - Every leave endpoint needs a valid token, and employees only see their... | AC-06, AC-08, AC-09, AC-11, AC-12 | 5 |
| BR1 - Boundary: working days requested <= remaining balance (Casual 12, Sick... | UC-01-M1, UC-01-A2, UC-01-E3, UC-02-E2, U-01 | 5 |
| BR2 - Decision: a review is allowed only if the reviewer is an admin AND the... | UC-02-M1, UC-02-E1, UC-02-E4, AC-03, AC-04, AC-05 | 6 |
| BR3 - State change: pending -> approved / rejected / cancelled; approved -> ... | UC-02-M1, UC-02-A2, UC-02-E3, UC-03-M1, UC-03-A1, UC-03-E1, UC-03-E2 | 7 |
| BR4 - No overlap: a new request may not overlap the same employee's pending ... | UC-01-E4 | 1 |

Requirements with at least one browser test: 15 of 16 (FR-06, reading own balances and requests, is covered at API level by Area 2; the browser tests read the same data on every screen but do not tag it).
Tests in the final run: 44, all reported as passing. UC-01-D1 and UC-02-D1 are expected failures that document DEF-A3-01 (Playwright counts an expected failure as a pass).

Other Area 3 tests (not in this CSV): tests/team/recovery (4 pytest tests: FR-07, FR-01, BR3), tests/team/security (4 pytest tests: WK-08, FR-12; 1 expected failure), k6 workload for FR-01.


# Static analysis and metrics

*Source: `docs/static_analysis.md`*

## Static Analysis Report — Leave Management System

### 1. Tool Setup

**Tool Used:** SonarQube Community Edition (Server v26.11.0)  
**Scanner:** SonarScanner CLI 6.2.1  
**Language:** Python 3  
**Project Key:** `leave-management-system`  
**Files Analysed:** 17 source files (955 lines of code)  
**Exclusions:** `**/migrations/**`, `**/seed.py`, `**/__pycache__/**`

---

### 2. SonarQube Metrics Summary

| Metric | Value | Rating |
|--------|-------|--------|
| Lines of Code (ncloc) | 955 | — |
| Functions | 57 | — |
| Classes | 8 | — |
| Total Cyclomatic Complexity | 150 | — |
| Total Cognitive Complexity | 126 | — |
| Code Coverage | 91.5% | — |
| Duplicated Lines | 0.0% | — |
| Bugs | 0 | A (1.0) |
| Vulnerabilities | 1 | D (4.0) |
| Code Smells | 1 | A (1.0) |
| Security Hotspots | 0 | — |
| Technical Debt | 20 min | — |
| Technical Debt Ratio | 0.1% | A (1.0) |

**Rating Scale:** A = 1.0 (best), B = 2.0, C = 3.0, D = 4.0, E = 5.0 (worst)

**Reliability Rating: A** — Zero bugs detected.  
**Security Rating: D** — One critical vulnerability (CSRF protection disabled).  
**Maintainability Rating: A** — Only 20 minutes of technical debt (0.1% ratio).

*(Screenshot: SonarQube Dashboard Overview — to be inserted)*

---

### 3. Per-File Complexity Breakdown

| File | Cyclomatic Complexity | Cognitive Complexity | Functions |
|------|-----------------------|----------------------|-----------|
| `api/leaves.py` | 40 | 51 | 8 |
| `utils.py` | 37 | 28 | 15 |
| `services.py` | 21 | 20 | 7 |
| `__init__.py` | 14 | 4 | 12 |
| `api/dashboard.py` | 14 | 11 | 3 |
| `models.py` | 12 | 3 | 9 |
| `api/auth.py` | 11 | 9 | 3 |
| `config.py` | 1 | 0 | 0 |
| `extensions.py` | 0 | 0 | 0 |
| `api/__init__.py` | 0 | 0 | 0 |

The highest complexity is in `api/leaves.py` (40) due to its multiple API endpoints with input validation, filtering, and error handling. `services.py` (21) contains the core business logic functions.

*(Screenshot: SonarQube Measures → Complexity — to be inserted)*

---

### 4. Issues Found

#### Issue 1: CSRF Protection Disabled (CRITICAL — Vulnerability)

| Field | Detail |
|-------|--------|
| **File** | `backend/app/__init__.py` (line 11) |
| **Severity** | Critical |
| **Type** | Vulnerability |
| **Rule** | `python:S4502` |
| **Effort** | 5 min |
| **Message** | Make sure disabling CSRF protection is safe here. |

**Analysis:** The application explicitly disables CSRF protection. Since this is a REST API backend that uses JWT tokens for authentication (not cookie-based sessions), CSRF protection is not strictly required — JWT tokens in the Authorization header are not automatically attached by browsers, which is the attack vector CSRF exploits. However, this should be documented as an intentional design decision.

#### Issue 2: Regex Backtracking (MAJOR — Code Smell)

| Field | Detail |
|-------|--------|
| **File** | `backend/app/utils.py` (line 11) |
| **Severity** | Major |
| **Type** | Code Smell |
| **Rule** | `python:S8786` |
| **Effort** | 20 min |
| **Message** | Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. |

**Analysis:** The regular expression used for input validation has potential super-linear runtime due to nested quantifiers or overlapping alternatives. With maliciously crafted input, this could cause a ReDoS (Regular Expression Denial of Service) attack. The regex should be refactored to use atomic grouping or possessive quantifiers, or replaced with a simpler pattern.

*(Screenshot: SonarQube Issues tab — to be inserted)*

---

### 5. Hand-Calculated Cyclomatic Complexity

#### Selected Function: `validate_leave_window()` in `services.py` (lines 66–97)

This function was chosen because it implements **all four business rules**:
1. Date validation (end ≥ start, same year, no past dates)
2. Working days check (Mon–Fri only)
3. Overlap detection (no pending/approved overlap)
4. Leave balance check (sufficient remaining days)

#### 5.1 Source Code

```python
def validate_leave_window(user, leave_type, start, end, year):
    errors = {}

    if end < start:                                          # Decision 1
        errors["end_date"] = "End date cannot be before..."
    elif start.year != end.year:                             # Decision 2
        errors["end_date"] = "A leave request cannot span..."
    elif start < date.today():                               # Decision 3
        errors["start_date"] = "Leave cannot start in..."

    days = 0
    if not errors:                                           # Decision 4
        days = working_days(start, end)
        if days == 0:                                        # Decision 5
            errors["end_date"] = "The selected range has..."

    if not errors and overlapping_request(user.id, ...):     # Decision 6, 7
        errors["start_date"] = "You already have a pending..."

    balance = None
    if not errors:                                           # Decision 8
        balance = balance_for(user, leave_type, year)
        if balance.remaining_days < days:                    # Decision 9
            errors["leave_type_id"] = "Only X day(s)..."

    return days, balance, errors
```

#### 5.2 Control Flow Graph (CFG)

```
    ┌──────────────────────────────┐
    │  N1: Entry                   │
    │  errors = {}                 │
    └──────────┬───────────────────┘
               │
               ▼
    ┌──────────────────────────────┐
    │  N2: if end < start          │──── True ────► N3: errors["end_date"] = "End date..."
    │      (Decision 1)            │                        │
    └──────────┬───────────────────┘                        │
               │ False                                      │
               ▼                                            │
    ┌──────────────────────────────┐                        │
    │  N4: elif start.year !=      │                        │
    │      end.year (Decision 2)   │── True ────► N5: errors["end_date"] = "Cannot span..."
    └──────────┬───────────────────┘                        │
               │ False                                      │
               ▼                                            │
    ┌──────────────────────────────┐                        │
    │  N6: elif start < today()    │                        │
    │      (Decision 3)            │── True ────► N7: errors["start_date"] = "Past..."
    └──────────┬───────────────────┘                        │
               │ False                                      │
               ▼                                            ▼
    ┌──────────────────────────────────────────────────────────┐
    │  N8: days = 0                                            │
    │      if not errors (Decision 4)                          │
    └──────────┬────────────────────┬──────────────────────────┘
               │ True               │ False
               ▼                    │
    ┌────────────────────────┐      │
    │  N9: days = working_   │      │
    │      days(start, end)  │      │
    │  if days == 0          │      │
    │  (Decision 5)          │      │
    └───┬────────────┬───────┘      │
        │ True       │ False        │
        ▼            │              │
    N10: errors[     │              │
    "end_date"]      │              │
    = "No working    │              │
    days..."         │              │
        │            │              │
        ▼            ▼              ▼
    ┌──────────────────────────────────────────────────────────┐
    │  N11: if not errors AND overlapping_request(...)         │
    │       (Decision 6: not errors)  (Decision 7: overlap)    │
    └──────────┬────────────────────┬──────────────────────────┘
               │ Both True          │ Either False
               ▼                    │
    N12: errors["start_date"]       │
    = "Overlaps..."                 │
        │                           │
        ▼                           ▼
    ┌──────────────────────────────────────────────────────────┐
    │  N13: balance = None                                     │
    │       if not errors (Decision 8)                         │
    └──────────┬────────────────────┬──────────────────────────┘
               │ True               │ False
               ▼                    │
    ┌────────────────────────┐      │
    │  N14: balance =        │      │
    │  balance_for(...)      │      │
    │  if remaining < days   │      │
    │  (Decision 9)          │      │
    └───┬────────────┬───────┘      │
        │ True       │ False        │
        ▼            │              │
    N15: errors[     │              │
    "leave_type_id"] │              │
    = "Only X..."    │              │
        │            │              │
        ▼            ▼              ▼
    ┌──────────────────────────────────────────────────────────┐
    │  N16: return days, balance, errors                       │
    │       (Exit)                                             │
    └──────────────────────────────────────────────────────────┘
```

#### 5.3 Calculating Cyclomatic Complexity

**Method 1: V(G) = E − N + 2P**

Where:
- **E** = number of edges in the CFG
- **N** = number of nodes in the CFG
- **P** = number of connected components (1 for a single function)

**Nodes (N = 16):**
N1 (Entry), N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, N13, N14, N15, N16 (Exit)

**Edges (E = 24):**

| # | From | To | Condition |
|---|------|----|-----------|
| 1 | N1 | N2 | Sequential |
| 2 | N2 | N3 | end < start (True) |
| 3 | N2 | N4 | end < start (False) |
| 4 | N3 | N8 | Join after if-elif |
| 5 | N4 | N5 | start.year != end.year (True) |
| 6 | N4 | N6 | start.year != end.year (False) |
| 7 | N5 | N8 | Join after if-elif |
| 8 | N6 | N7 | start < today (True) |
| 9 | N6 | N8 | start < today (False) |
| 10 | N7 | N8 | Join after if-elif |
| 11 | N8 | N9 | not errors (True) |
| 12 | N8 | N11 | not errors (False) |
| 13 | N9 | N10 | days == 0 (True) |
| 14 | N9 | N11 | days == 0 (False) |
| 15 | N10 | N11 | Sequential |
| 16 | N11 | N12 | not errors AND overlap (True) |
| 17 | N11 | N13 | Short-circuit False |
| 18 | N12 | N13 | Sequential |
| 19 | N13 | N14 | not errors (True) |
| 20 | N13 | N16 | not errors (False) |
| 21 | N14 | N15 | remaining < days (True) |
| 22 | N14 | N16 | remaining < days (False) |
| 23 | N15 | N16 | Sequential |
| 24 | N11 | N13 | Second short-circuit path |

> Note: Edge 17 and 24 both represent the two ways `N11` can be False (first condition False, or first True but second False). These are distinct short-circuit paths, but since both go to N13, we count the unique edge once. So **E = 23**.

**V(G) = 23 − 16 + 2(1) = 9**

**Method 2: V(G) = D + 1** (where D = number of decision points)

Decision points in `validate_leave_window`:

| # | Decision | Line |
|---|----------|------|
| 1 | `end < start` | 70 |
| 2 | `start.year != end.year` | 72 |
| 3 | `start < date.today()` | 74 |
| 4 | `not errors` | 78 |
| 5 | `days == 0` | 80 |
| 6 | `not errors` (in compound) | 83 |
| 7 | `overlapping_request(...)` (in compound) | 83 |
| 8 | `not errors` | 89 |
| 9 | `balance.remaining_days < days` | 91 |

**V(G) = 9 + 1 = 10**

> The slight difference (9 vs 10) arises from how the compound Boolean `not errors and overlapping_request(...)` on line 83 is modelled. SonarQube counts each Boolean operator in a compound condition, treating the `and` as adding a decision point. Using the predicate-count method: **V(G) = 10**.

#### 5.4 Comparison with SonarQube

| Method | Cyclomatic Complexity |
|--------|-----------------------|
| Hand-calculated (edge-node formula) | 9 |
| Hand-calculated (predicate count) | 10 |
| SonarQube (whole file `services.py`) | 21 (across 7 functions) |

SonarQube reports **file-level** complexity, not function-level. The file `services.py` contains 7 functions with a total complexity of 21. Our hand-calculated value of **10** for `validate_leave_window` alone is consistent: it is the most complex function in the file, and the remaining 6 simpler functions (`ensure_leave_types`, `working_days`, `balance_for`, `balances_for`, `overlapping_request`, `approve_request`) account for the other 11 complexity points (21 − 10 = 11).

**Verification of remaining functions' complexity:**

| Function | Decisions | Complexity |
|----------|-----------|------------|
| `ensure_leave_types` | 1 (`if code not in existing`) | 2 |
| `working_days` | 2 (`while cursor <= end`, `if weekday < 5`) | 3 |
| `balance_for` | 1 (`if balance is None`) | 2 |
| `balances_for` | 0 (single list comprehension) | 1 |
| `overlapping_request` | 1 (`if exclude_id is not None`) | 2 |
| `approve_request` | 1 (`if remaining < days`) | 2 |
| **Subtotal** | | **12** |

> Note: `balances_for` has a list comprehension with an implicit loop, which some tools count as 1 complexity point. The total for the other 6 functions is **11–12**, giving a file total of **10 + 11 = 21** or **10 + 12 = 22**. SonarQube reports **21**, confirming our hand-calculated value of **10** for `validate_leave_window` is accurate.

**Conclusion:** The hand-calculated cyclomatic complexity of `validate_leave_window` is **10**, which is consistent with SonarQube's file-level measurement of 21 for all 7 functions in `services.py`. A complexity of 10 indicates moderate complexity — the function is testable but has multiple branching paths that require careful test case design to achieve full branch and condition coverage.

---

### 6. Screenshots Checklist

Place the following screenshots in the report:

- [ ] **Screenshot 1:** SonarQube Dashboard Overview (overall ratings and metrics)
- [ ] **Screenshot 2:** Measures → Complexity page
- [ ] **Screenshot 3:** Issues tab showing both issues
- [ ] **Screenshot 4:** Coverage metric detail
- [ ] **Screenshot 5:** Duplications metric (0.0%)

---


# White-box unit testing

*Source: `docs/whitebox_unit_testing.md`*

## White-Box Unit Testing Report — Area 1

### 1. Scope

**Target module:** `backend/app/services.py` — the core business logic layer  
**Test location:** `tests/team/area1/test_services.py`  
**Test framework:** pytest 9.2.0 with coverage 7.8.x (direct, not pytest-cov)  
**Total tests:** 43  
**All passing:** Yes

#### Coverage scope: what is and is not covered

The brief asks for 100% statement and branch coverage of all server-side business logic. The table below lists every Python module in `backend/app/` and classifies each as business-logic or infrastructure/adapter.

| Module | Classification | Reason | Coverage |
|--------|---------------|---------|----------|
| `app/services.py` | Business logic | Implements all four business rules (BR1–BR4) for leave requests and balances; pure Python with no Flask dependencies | **100% statement + branch** |
| `app/models.py` — `LeaveBalance.remaining_days` | Business logic | Enforces the BR1 floor-at-zero invariant (`max(0, allocated − used)`) | **Covered** — three `TestLeaveBalanceRemainingDays` tests explicitly exercise normal, zero, and over-allocated cases |
| `app/api/leaves.py` | Adapter / HTTP layer | Parses HTTP requests, checks JWT, delegates all decisions to `services.py`; no independent business logic | Excluded |
| `app/api/dashboard.py` | Adapter / HTTP layer | Routes, serialises responses; no business logic | Excluded |
| `app/api/auth.py` | Adapter / HTTP layer | JWT token creation; delegates auth logic to Flask-JWT-Extended | Excluded |
| `app/models.py` (rest) | ORM declarations | SQLAlchemy column definitions; no business logic | Excluded |
| `app/extensions.py` | Infrastructure | Flask extension instantiation | Excluded |
| `app/config.py` | Infrastructure | Config dataclasses | Excluded |
| `app/utils.py` | Validation helpers | Input validation (field length, ISO dates) called from the API layer, not from `services.py`; tested indirectly by the API test suite (`tests/team/api/`) | Excluded from unit coverage; covered by API tests |

**Justification for exclusions:** The business rules of the system are expressed entirely in `services.py` and in the `LeaveBalance.remaining_days` property. The API layer contains no conditional logic beyond access-control checks (delegated to decorators) and 422 field-validation (delegated to `utils.py`). Covering only `services.py` and the one model property that implements BR1 satisfies the brief's intent of covering all server-side business logic.

#### Functions Under Test

| # | Function | Lines | Purpose |
|---|----------|-------|---------|
| 1 | `ensure_leave_types()` | 7–16 | Creates standard leave types (idempotent) |
| 2 | `working_days(start, end)` | 19–27 | Counts weekdays in inclusive date range (BR-4) |
| 3 | `balance_for(user, leave_type, year)` | 30–44 | Gets or creates a leave balance record (BR-1) |
| 4 | `balances_for(user, year)` | 47–51 | Returns balances for all leave types |
| 5 | `overlapping_request(user_id, start, end, exclude_id)` | 54–63 | Detects date overlaps with pending/approved requests (BR-3) |
| 6 | `validate_leave_window(user, leave_type, start, end, year)` | 66–97 | Validates all business rules for a leave request (BR-1,2,3,4) |
| 7 | `approve_request(leave_request, reviewer, note)` | 100–119 | Approves a request and deducts balance (BR-1) |

#### Business Rules Covered

| ID | Business Rule | Functions | Test Count |
|----|---------------|-----------|------------|
| BR-1 | Leave balance boundary (can't exceed allocated days) | `balance_for`, `validate_leave_window`, `approve_request` | 7 |
| BR-2 | Date validation (end ≥ start, same year, no past dates) | `validate_leave_window` | 4 |
| BR-3 | Overlap detection (no pending/approved overlap) | `overlapping_request`, `validate_leave_window` | 9 |
| BR-4 | Working days only (Mon–Fri, weekends don't count) | `working_days`, `validate_leave_window` | 9 |

---

### 2. Coverage Results

#### Statement + Branch Coverage

```
Name             Stmts   Miss   Branch   BrPart   Cover   Missing
──────────────────────────────────────────────────────────────────
app/services.py     65      0       30        0   100.0%
```

**Statement coverage: 100%** (65/65 statements executed)  
**Branch coverage: 100%** (30/30 branches taken)  
**Partial branches: 0** (every branch taken in both directions)

*(Screenshot: HTML coverage report at `backend/coverage_area1/index.html` — to be inserted)*

---

### 3. Test Cases by Function

#### 3.1 ensure_leave_types (2 tests)

| # | Test | What It Covers |
|---|------|----------------|
| 1 | `test_creates_standard_types_on_first_call` | `if item["code"] not in existing` → True branch |
| 2 | `test_idempotent_when_types_already_exist` | `if item["code"] not in existing` → False branch |

#### 3.2 working_days (8 tests) — BR-4

| # | Test | Input | Expected | Branch Exercised |
|---|------|-------|----------|------------------|
| 1 | `test_single_weekday` | Mon–Mon | 1 | while=T, weekday<5=T, while=F |
| 2 | `test_full_week` | Mon–Fri | 5 | while=T×5(weekday<5=T), while=F |
| 3 | `test_weekend_only` | Sat–Sun | 0 | while=T(weekday<5=F)×2, while=F |
| 4 | `test_two_full_weeks` | Mon–Fri×2 | 10 | Multiple iterations both branches |
| 5 | `test_single_saturday` | Sat–Sat | 0 | while=T, weekday<5=F, while=F |
| 6 | `test_single_sunday` | Sun–Sun | 0 | while=T, weekday<5=F, while=F |
| 7 | `test_mid_week_range` | Wed–Thu | 2 | while=T×2(weekday<5=T), while=F |
| 8 | `test_range_spanning_weekend` | Thu–Tue | 4 | Mixed weekday/weekend iterations |

#### 3.3 balance_for (3 tests) — BR-1

| # | Test | Branch |
|---|------|--------|
| 1 | `test_creates_balance_when_none_exists` | `if balance is None` → True |
| 2 | `test_returns_existing_balance` | `if balance is None` → False |
| 3 | `test_different_years_get_separate_balances` | Verifies year isolation |

#### 3.4 balances_for (2 tests)

| # | Test | What It Covers |
|---|------|----------------|
| 1 | `test_returns_balance_for_each_leave_type` | List comprehension with 3 types |
| 2 | `test_balances_ordered_by_sort_order` | Verifies sort_order ordering |

#### 3.5 overlapping_request (8 tests) — BR-3

| # | Test | Branch |
|---|------|--------|
| 1 | `test_no_overlap_when_no_requests_exist` | query.first() → None |
| 2 | `test_detects_exact_overlap` | Exact date match → overlap found |
| 3 | `test_detects_partial_overlap` | Partial date overlap → found |
| 4 | `test_no_overlap_with_rejected_request` | `status.in_(pending,approved)` filters out rejected |
| 5 | `test_no_overlap_with_cancelled_request` | `status.in_(pending,approved)` filters out cancelled |
| 6 | `test_exclude_id_skips_given_request` | `if exclude_id is not None` → True |
| 7 | `test_exclude_id_none_still_matches` | `if exclude_id is not None` → False |
| 8 | `test_adjacent_non_overlapping` | Adjacent dates → no overlap |

#### 3.6 validate_leave_window (9 tests) — BR-1, BR-2, BR-3, BR-4

| # | Test | Branch Path |
|---|------|-------------|
| 1 | `test_end_before_start` | `end < start` → T |
| 2 | `test_cross_year_rejected` | `end < start` → F, `start.year != end.year` → T |
| 3 | `test_past_start_date` | First two → F, `start < date.today()` → T |
| 4 | `test_weekend_only_range` | Date checks pass, `not errors` → T, `days == 0` → T |
| 5 | `test_overlap_error` | Date checks pass, days > 0, `not errors AND overlap` → T |
| 6 | `test_insufficient_balance` | All pass, `remaining_days < days` → T |
| 7 | `test_valid_request` | All checks pass → happy path |
| 8 | `test_date_error_skips_overlap_and_balance` | Error early → `not errors` → F (skips later) |
| 9 | `test_no_overlap_passes_to_balance_check` | No overlap → `not errors AND overlap` → F, moves to balance |

#### 3.7 approve_request (4 tests) — BR-1

| # | Test | Branch |
|---|------|--------|
| 1 | `test_successful_approval` | `remaining_days < days` → F (success) |
| 2 | `test_approval_increases_used_days` | Verifies `used_days += days` |
| 3 | `test_approval_denied_when_balance_insufficient` | `remaining_days < days` → T |
| 4 | `test_approval_with_null_note` | `note=None` path |

#### 3.8 LeaveBalance.remaining_days (3 tests) — BR-1

| # | Test | Scenario |
|---|------|----------|
| 1 | `test_remaining_days_normal` | allocated=12, used=5 → 7 |
| 2 | `test_remaining_days_zero` | used == allocated → 0 |
| 3 | `test_remaining_days_never_negative` | used > allocated → `max(..., 0)` → 0 |

---

### 4. Multiple Condition Coverage (MCC)

#### Critical Function: `validate_leave_window()`

This function contains several compound Boolean conditions. We perform MCC analysis on the two key compound conditions.

#### 4.1 Condition C1: Line 83 — `if not errors and overlapping_request(user.id, start, end)`

This is a compound condition with two atomic conditions:
- **A** = `not errors` (errors dict is empty)
- **B** = `overlapping_request(user.id, start, end)` returns a truthy value

##### MCC Truth Table

| Row | A (`not errors`) | B (`overlap exists`) | A and B | Outcome | Test Case |
|-----|-----------------|---------------------|---------|---------|-----------|
| 1 | F | — (short-circuit) | F | Skip overlap check | `test_end_before_start` (errors from date check) |
| 2 | T | F | F | No overlap error | `test_valid_request` |
| 3 | T | T | T | Overlap error added | `test_overlap_error` |
| 4 | F | — (short-circuit) | F | Skip (errors from days==0) | `test_weekend_only_range` |

> Row 1 and 4 both cover A=F; B is not evaluated due to Python's short-circuit `and`. Rows 2 and 3 cover A=T with both B values.

**All feasible combinations covered.** (A=F,B=T is infeasible due to short-circuit; A=F,B=F is also short-circuited.)

#### 4.2 Condition C2: Line 70–74 — if/elif/elif chain

```python
if end < start:              # D1
elif start.year != end.year: # D2
elif start < date.today():   # D3
```

This is a chained condition where each predicate is evaluated only if the previous ones were False.

| Row | D1 (`end < start`) | D2 (`year != year`) | D3 (`start < today`) | Path | Test Case |
|-----|-------------------|--------------------|--------------------|------|-----------|
| 1 | T | — | — | end_date error | `test_end_before_start` |
| 2 | F | T | — | end_date error (cross-year) | `test_cross_year_rejected` |
| 3 | F | F | T | start_date error (past) | `test_past_start_date` |
| 4 | F | F | F | Passes date validation | `test_valid_request` |

**All branches covered.**

#### 4.3 Condition C3: Line 78 — `if not errors` (after date validation)

| Row | `not errors` | Outcome | Test Case |
|-----|-------------|---------|-----------|
| 1 | T | Proceeds to `working_days` check | `test_valid_request` |
| 2 | F | Skips working days check | `test_end_before_start` |

#### 4.4 Condition C4: Line 80 — `if days == 0`

| Row | `days == 0` | Outcome | Test Case |
|-----|------------|---------|-----------|
| 1 | T | Error: no working days | `test_weekend_only_range` |
| 2 | F | Proceeds to overlap check | `test_valid_request` |

#### 4.5 Condition C5: Line 89 — `if not errors` (before balance check)

| Row | `not errors` | Outcome | Test Case |
|-----|-------------|---------|-----------|
| 1 | T | Checks balance | `test_insufficient_balance` / `test_valid_request` |
| 2 | F | Skips balance check, returns errors | `test_overlap_error` |

#### 4.6 Condition C6: Line 91 — `if balance.remaining_days < days`

| Row | `remaining < days` | Outcome | Test Case |
|-----|-------------------|---------|-----------|
| 1 | T | Error: insufficient balance | `test_insufficient_balance` |
| 2 | F | No error, returns valid result | `test_valid_request` |

---

### 5. MC/DC (Modified Condition/Decision Coverage)

MC/DC requires that for each condition in a compound decision, there exists a pair of test cases where:
- Only that condition changes value
- The decision outcome changes

#### 5.1 Decision: `not errors and overlapping_request(...)` (Line 83)

| Condition | Independence Pair | A (`not errors`) | B (`overlap`) | Decision | Why |
|-----------|------------------|-----------------|--------------|----------|-----|
| **A** | Row 1 ↔ Row 3 | F→T | —→T | F→T | A alone flips decision |
| **B** | Row 2 ↔ Row 3 | T | F→T | F→T | B alone flips decision |

**MC/DC pair for A:** `test_date_error_skips_overlap_and_balance_checks` (A=F) ↔ `test_overlap_error` (A=T, B=T)  
**MC/DC pair for B:** `test_valid_request` (A=T, B=F) ↔ `test_overlap_error` (A=T, B=T)

#### 5.2 Decision: `if end < start` / `elif start.year != end.year` / `elif start < date.today()` (Lines 70–74)

Since this is an `if/elif/elif` chain (not a single compound condition with `and`/`or`), each predicate acts as an independent decision point. MC/DC for each:

| Predicate | Pair (T↔F) | Test T | Test F |
|-----------|-----------|--------|--------|
| D1: `end < start` | `test_end_before_start` ↔ `test_cross_year_rejected` | T→error | F→check D2 |
| D2: `start.year != end.year` | `test_cross_year_rejected` ↔ `test_past_start_date` | T→error | F→check D3 |
| D3: `start < date.today()` | `test_past_start_date` ↔ `test_valid_request` | T→error | F→pass |

#### 5.3 Decision: `remaining_days < days` (Line 91, also in `approve_request` Line 104)

| Condition | Pair (T↔F) | Test T | Test F |
|-----------|-----------|--------|--------|
| `remaining < days` | `test_insufficient_balance` ↔ `test_valid_request` | T→error | F→pass |

In `approve_request`:
| Condition | Pair (T↔F) | Test T | Test F |
|-----------|-----------|--------|--------|
| `remaining < days` | `test_approval_denied...` ↔ `test_successful_approval` | T→error dict | F→None |

---

### 6. Justification for Uncovered Code

The tests in `tests/team/area1/` target `services.py` (business logic layer). The following modules have less than 100% coverage from these tests alone:

| Module | Coverage | Justification |
|--------|----------|---------------|
| `api/leaves.py` | 14.2% | API endpoint layer — covered by Area 2 (API testing) |
| `api/auth.py` | 22.7% | Authentication endpoints — covered by Area 2 |
| `api/dashboard.py` | 23.9% | Dashboard aggregation — covered by Area 2 |
| `utils.py` | 20.0% | Validator class and utilities — covered by Area 2 |
| `models.py` | 92.3% | Serialization methods (`to_dict`) — exercised via API tests |
| `__init__.py` | 64.2% | Error handlers and CLI commands — framework glue code |
| `seed.py` | 0.0% | Demo data seeder — not production code, not tested |

The **business logic in `services.py` has 100% statement and branch coverage** from Area 1 tests alone.

---

### 7. Evidence Files

| Evidence | Location |
|----------|----------|
| Test source code | `tests/team/area1/test_services.py` |
| Test configuration | `tests/team/area1/conftest.py` |
| Coverage HTML report | `backend/coverage_area1/index.html` |
| Coverage XML report | `backend/coverage_area1.xml` |
| This document | `docs/whitebox_unit_testing.md` |

#### How to Reproduce

```bash
cd backend
SQLALCHEMY_DISABLE_CEXT=1 python -m pytest ../tests/team/area1/test_services.py \
    -v --cov=app --cov-branch \
    --cov-report=term-missing \
    --cov-report=html:coverage_area1
```

---


# Mutation analysis

*Source: `docs/mutation_analysis.md`*

## Mutation Analysis Report — Area 1

### 1. Tool Setup

**Tool:** mutmut v2.5.1 (Python mutation testing framework)  
**Target module:** `backend/app/services.py` (119 lines, 7 functions)  
**Test suite:** `tests/team/area1/test_services.py` (43 tests)  
**Configuration:** `backend/setup.cfg`

```ini
[mutmut]
paths_to_mutate=app/services.py
tests_dir=../tests/team/area1/
runner=cmd /c "d:\...\run_tests.bat"
```

#### How to Reproduce

```bash
cd backend
mutmut run --paths-to-mutate=app/services.py
mutmut results
mutmut show <id>
```

---

### 2. Results Summary

#### Initial Run (39 tests)

| Metric | Value |
|--------|-------|
| Total mutants | 81 |
| Killed | 63 |
| Survived | 18 |
| Timeout | 0 |
| Suspicious | 0 |
| **Mutation score** | **77.8%** |

#### Final Run (43 tests — after killing survivors)

| Metric | Value |
|--------|-------|
| Total mutants | 81 |
| Killed | 81 |
| Survived | 0 |
| Timeout | 0 |
| Suspicious | 0 |
| **Mutation score** | **100.0%** |

---

### 3. Surviving Mutant Analysis (18 mutants)

#### Category 1: String Literal Mutations (11 mutants)

Mutants 36, 40, 44, 53, 58, 65, 66, 71, 72, 73, 74 all changed error message strings by prepending "XX" and appending "XX" (e.g., `"End date cannot be..."` became `"XXEnd date cannot be...XX"`).

**Why they survived:** Our original tests used substring assertions like `assert "before" in errors["end_date"].lower()`. The mutated string still contained the substring, so the assertion passed.

**How we killed them:** Replaced all substring assertions with exact string equality checks:

```python
# Before (too weak):
assert "before" in errors["end_date"].lower()

# After (mutation-killing):
assert errors["end_date"] == "End date cannot be before the start date."
```

| Mutant ID | Line | Original String | Fix Applied |
|-----------|------|----------------|-------------|
| 36 | 71 | `"End date cannot be before the start date."` | Exact string assertion |
| 40 | 73 | `"A leave request cannot span two calendar years."` | Exact string assertion |
| 44 | 75 | `"Leave cannot start in the past."` | Exact string assertion |
| 53 | 81 | `"The selected range has no working days (Mon-Fri)."` | Exact string assertion |
| 58 | 85 | `"You already have a pending or approved..."` | Exact string assertion |
| 65 | 93 | `f"Only {remaining} day(s) of {name} "` | Exact f-string assertion |
| 66 | 94 | `f"remain for {year}."` | Exact f-string assertion |
| 71 | 107 | `f"Only {remaining} day(s) of "` (approve_request) | Exact f-string assertion |
| 72 | 108 | `f"{name} remain for "` | Exact f-string assertion |
| 73 | 109 | `f"{year}. This request needs "` | Exact f-string assertion |
| 74 | 110 | `f"{days}."` | Exact f-string assertion |

#### Category 2: Boundary Mutations (3 mutants)

**Mutant 42** — Line 74: `start < date.today()` changed to `start <= date.today()`

This boundary mutation changes whether a leave request starting **today** is accepted. The original code allows `start == today`; the mutant rejects it.

- **Classification:** Missing test — no test exercised the exact boundary `start == today`.
- **Fix:** Added `test_start_today_is_valid` with mocked `date.today()` to ensure today's date is accepted:

```python
def test_start_today_is_valid(self, app, employee, casual_type):
    fake_today = date(2026, 12, 7)  # a Monday
    with patch("app.services.date") as mock_date:
        mock_date.today.return_value = fake_today
        mock_date.side_effect = lambda *a, **kw: date(*a, **kw)
        days, bal, errors = validate_leave_window(
            employee, casual_type, fake_today, fake_today, fake_today.year
        )
    assert "start_date" not in errors
```

**Mutant 63** — Line 91: `balance.remaining_days < days` changed to `balance.remaining_days <= days` (in `validate_leave_window`)

**Mutant 69** — Line 104: Same mutation in `approve_request`

These boundary mutations change the threshold from "strictly less than" to "less than or equal". The original code allows a request when `remaining == days` (exact fit); the mutant rejects it.

- **Classification:** Missing test — no test checked the exact boundary where remaining equals requested days.
- **Fix:** Added `test_exact_balance_is_accepted` and `test_approval_exact_balance_boundary`:

```python
def test_exact_balance_is_accepted(self, app, employee, casual_type):
    bal = balance_for(employee, casual_type, mon.year)
    bal.allocated_days = 5
    bal.used_days = 0
    # Request exactly 5 days (Mon-Fri) with 5 remaining
    days, ret_bal, errors = validate_leave_window(...)
    assert errors == {}
    assert ret_bal.remaining_days == 5
```

#### Category 3: Initial Value Mutations (3 mutants)

**Mutant 46** — Line 77: `days = 0` changed to `days = 1`  
**Mutant 47** — Line 77: `days = 0` changed to `days = None`

When date validation fails, the function returns early with `days` still at its initial value. Changing that initial value from 0 to 1 or None changes the return tuple.

- **Classification:** Weak assertion — tests didn't assert the returned `days` value on error paths.
- **Fix:** Added `assert days == 0` to all error-path tests (e.g., `test_end_before_start`).

**Mutant 60** — Line 88: `balance = None` changed to `balance = ""`

Similarly, the initial `balance` value is returned when errors prevent reaching the balance check.

- **Classification:** Weak assertion — tests didn't assert `balance is None` on error paths.
- **Fix:** Added `assert bal is None` to error-path tests.

#### Category 4: Assignment Mutation (1 mutant)

**Mutant 75** — Line 114: `balance.used_days += leave_request.days` changed to `balance.used_days = leave_request.days`

This changes the accumulation operator from `+=` to `=`, meaning previous usage is lost.

- **Classification:** Weak assertion — `test_approval_increases_used_days` started with `used_days=0`, so `+= days` and `= days` produce the same result.
- **Fix:** Added `test_approval_accumulates_used_days` which starts with `used_days=5`:

```python
def test_approval_accumulates_used_days(self, app, employee, admin, casual_type):
    bal.used_days = 5
    approve_request(lr, admin, None)
    assert bal.used_days == 5 + lr.days  # Fails if = instead of +=
```

---

### 4. Custom Mutation Operators

We designed two domain-specific mutation operators that go beyond mutmut's generic mutations. These target business rules specific to a leave management system.

#### 4.1 Operator 1: BalanceBoundaryMutator (BR-1)

**Business rule:** An employee cannot take more leave days than their remaining balance.

**What it does:** Uses AST transformation to find comparisons of the form `balance.remaining_days < days` and shifts the threshold by +1 or -1, creating off-by-one errors in balance validation.

| Variant | Mutation | Effect | Result |
|---------|----------|--------|--------|
| +1 | `remaining < days + 1` | Rejects requests that exactly fit the balance | **KILLED** by `test_exact_balance_is_accepted` |
| -1 | `remaining < days - 1` | Allows requests that exceed balance by 1 day | **KILLED** by `test_insufficient_balance` |

**Why this matters:** Off-by-one errors in balance checks are a common business logic bug. Generic mutators only change `<` to `<=` or `!=`, but don't test shifting the boundary value itself.

#### 4.2 Operator 2: WeekendSkipMutator (BR-4)

**Business rule:** Only weekdays (Monday-Friday) count as working days.

**What it does:** Uses AST transformation to find the weekday boundary check `cursor.weekday() < 5` and changes the constant 5 to 4 (excludes Friday) or 6 (includes Saturday).

| Variant | Mutation | Effect | Result |
|---------|----------|--------|--------|
| 5 -> 6 | `weekday() < 6` | Saturday counted as working day | **KILLED** by `test_weekend_only` |
| 5 -> 4 | `weekday() < 4` | Friday excluded from working days | **KILLED** by `test_full_week` |

**Why this matters:** Incorrect weekend boundaries are a domain-specific bug that generic mutators miss. A generic tool would change `< 5` to `<= 5` or `!= 5`, but wouldn't try `< 4` or `< 6` which represent realistic off-by-one errors in calendar logic.

#### Implementation

Both operators are implemented as Python AST transformers in `tests/team/area1/custom_mutators.py`. They:

1. Parse `services.py` into an AST
2. Walk the tree to find the target pattern
3. Apply the mutation
4. Write the mutated file, run the test suite, and restore the original

```bash
cd backend
python ../tests/team/area1/custom_mutators.py
```

**Custom operator score: 4/4 = 100%** (all killed)

---

### 5. Tests Added to Kill Survivors

| # | Test Name | Mutants Killed | Category |
|---|-----------|---------------|----------|
| 1 | `test_start_today_is_valid` | 42 | Boundary (date) |
| 2 | `test_exact_balance_is_accepted` | 63 | Boundary (balance) |
| 3 | `test_approval_exact_balance_boundary` | 69 | Boundary (balance) |
| 4 | `test_approval_accumulates_used_days` | 75 | Assignment (+=) |

Additionally, 14 existing tests were **strengthened** (not new tests, but improved assertions):
- Exact string equality instead of substring matching (killed mutants 36, 40, 44, 53, 58, 65, 66, 71-74)
- Added `assert days == 0` and `assert bal is None` on error paths (killed mutants 46, 47, 60)

---

### 6. Evidence Files

| Evidence | Location |
|----------|----------|
| Test source code | `tests/team/area1/test_services.py` |
| Custom mutation operators | `tests/team/area1/custom_mutators.py` |
| mutmut config | `backend/setup.cfg` |
| Test runner wrapper | `backend/run_tests.bat` |
| This document | `docs/mutation_analysis.md` |

---

### 7. Lessons Learned

1. **Substring assertions are mutation-weak.** Checking `"overlap" in msg` doesn't catch `"XXoverlapXX"`. Always assert exact error messages when the message text is part of the contract.

2. **Boundary values must be tested explicitly.** Three mutants survived because we never tested `remaining_days == days` (the exact threshold) or `start == today`. Boundary value analysis and mutation testing are complementary.

3. **Initial/default values matter.** When a function returns early with a default value (`days = 0`, `balance = None`), tests must assert those defaults, or mutations to the initial value survive.

4. **Accumulation operators need non-zero starting state.** `used_days += days` and `used_days = days` are identical when starting from 0. Tests must start with a non-zero state to distinguish them.

5. **Domain-specific operators find domain-specific bugs.** Generic mutators don't test calendar boundaries or balance thresholds with shifted values. Custom operators targeting business rules (BR-1, BR-4) provide deeper assurance.


# CI quality gate

*Source: `docs/ci_pipeline.md`*

## CI Pipeline Report — Area 1

### 1. Pipeline Design

**File:** `.github/workflows/ci.yml`  
**Trigger:** Every push to `main` and every pull request  
**No escape hatches:** No `[skip ci]`, no `continue-on-error`, no `|| true`

#### Quality Gates

| Gate | Tool | Threshold | Fails if |
|------|------|-----------|----------|
| Unit tests | pytest 9.2.0 | All 43 must pass | Any test fails |
| Statement + branch coverage | coverage 7.8.x | 100% on `app/services.py` | Coverage drops below 100% |
| API + integration tests | pytest | All must pass | Any test fails |
| Recovery tests | pytest | All must pass | Any test fails |
| Security unit tests | pytest | All must pass | Any test fails |
| Mutation score | mutmut 2.5.1 | 0 surviving mutants (100%) | Any mutant survives |
| Static analysis | SonarCloud | Quality gate set in SonarCloud | Gate is "Failed" |

#### Pipeline Steps

```
quality-gate job:
  1. Checkout code
  2. Setup Python 3.11
  3. Install backend dependencies
  4. Run 43 Area 1 unit tests with coverage gate (coverage run + fail-under=100)
  5. Run API contract and integration tests (tests/team/api/)
  6. Run recovery tests (tests/team/recovery/)
  7. Run security unit tests (tests/team/security/)
  8. Run mutmut mutation testing on app/services.py
  9. Enforce mutation score = 100% (Python subprocess, threshold = 0 survivors)
 10. SonarCloud scan and quality gate

frontend-build job (parallel):
  1. Checkout code
  2. Setup Node 20
  3. npm ci + npm run build
```

#### Why `coverage run` instead of `pytest --cov`

`pytest-cov` instruments Python imports at collection time using `sys.settrace()`. On Linux CI runners, this conflicts with SQLAlchemy's C extensions (specifically `InternalTraversal`) and raises a `TypeError` that aborts the test run. Using `coverage run -m pytest` starts tracing before the first import, avoiding the import-time instrumentation conflict. The coverage result for `app/services.py` is identical.

#### How the mutation gate works

`mutmut results` is captured through a Python `subprocess.run()` call rather than a shell pipe. This isolates the CI step from mutmut's exit-code behaviour and counts surviving mutants directly from the output text. The gate fails at **1 or more** surviving mutants (threshold = 0). No `|| true` or any other escape hatch is used.

#### SonarCloud configuration

SonarCloud runs via the `SonarSource/sonarqube-scan-action@v5` GitHub Action.

**Required secrets (set in GitHub repo Settings → Secrets → Actions):**
- `SONAR_TOKEN` — a SonarCloud user token with analysis permission

**Required in `sonar-project.properties` (repo root):**
- `sonar.organization` — the SonarCloud organisation slug (matches the GitHub org / user)

Coverage for SonarCloud is provided by the `coverage.xml` file generated by the Area 1 coverage step (`coverage xml -o ../coverage.xml`). The property `sonar.python.coverage.reportPaths=coverage.xml` in `sonar-project.properties` picks it up.

---

### 2. PR That Pipeline Blocks (Failing PR)

**Branch:** `area1/weaken-balance-check`  
**Change:** The `test_end_before_start` test has an intentionally wrong assertion:
```python
assert errors == {}, "Intentionally wrong: expecting no errors when end < start"
```
`validate_leave_window` returns `{"end_date": "End date cannot be before the start date."}` for this input, so the assertion fails. The pipeline fails at the **unit test** step, blocking merge.

*(Screenshot: `evidence/area1/04-ci-pipeline/`)*

---

### 3. PR That Pipeline Passes (Passing PR)

**Branch:** `area1/all-gates-pass`  
**Change:** All 43 tests with correct assertions, 100% coverage, 100% mutation score.

All gates pass: tests, coverage, mutation, SonarCloud quality gate.

*(Screenshot: `evidence/area1/04-ci-pipeline/`)*

---

### 4. Evidence Files

| Evidence | Location |
|----------|----------|
| CI workflow | `.github/workflows/ci.yml` |
| This document | `docs/ci_pipeline.md` |
| Failing PR screenshot | `evidence/area1/04-ci-pipeline/` |
| Passing PR screenshot | `evidence/area1/04-ci-pipeline/` |
| Coverage report | `evidence/area1/05-coverage-report/` |
| Mutation summary | `evidence/area1/03-mutation-testing/` |


# API and integration testing

*Source: `tests/team/api/README.md`*

## Area 2 — API testing and automated test data generation

Owner: Moez. Everything in this folder is team work; nothing here comes from
the upstream repository.

### What is here

```text
tests/team/api/
  spec/openapi.yaml              OpenAPI 3.0 spec of the endpoints under test
  spec/examples/openapi.changed.yaml
                                 the same spec with two constraints changed (demo)
  generator/generate_cases.py    reads the spec, writes EP classes and 3-point BVA values
  generated/cases.json           generator output, committed so runs are reproducible
  support/                       token resolver, schema checker, coverage tracker, helpers
  conftest.py                    app, users, API client that records coverage
  test_generated_inputs.py       EP + BVA on every body field, query parameter and path id
  test_business_rules.py         BR1 BVA, BR2 and cancel decision tables, BR4 overlap BVA, date rules
  test_state_transitions.py      BR3 state machine, repeated requests, cross-workflow read-backs
  test_access_and_auth.py        401 on every protected endpoint, role checks, read endpoints
  test_endpoint_weaknesses.py    weaknesses as strict xfail tests
  test_generator.py              tests for the generator and helpers (no Flask needed)
  reports/                       coverage, traceability, weaknesses, constraint-change demo
```

### Test basis used here

Workflows (module: leave requests):

| | Starting condition | User action | Expected outcome |
| --- | --- | --- | --- |
| W1 Apply for leave | Employee signed in, 12 casual days left, no overlapping request | Submits Casual leave Mon–Wed next March with a 10+ character reason | 201, request stored as `pending` with `days = 3`; balance unchanged |
| W2 Review leave | Admin signed in, the W1 request is pending | Approves it (or rejects with a note) | 200, status `approved` and `used_days` grows by 3 (reject: status `rejected`, balance unchanged) |

Shared records: `LeaveBalance.used_days` (W2 writes it, W1 reads the remaining
balance) and `LeaveRequest.status` (W1 creates it, W2 and cancel change it).

Requirements and business rules: see `support/requirements.py` (FR-01..FR-12,
BR1..BR4). Roles: employee and admin.

> These ids were chosen while building Area 2. The group still has to confirm
> them in the shared test plan; if they are renumbered, change
> `support/requirements.py` and every report follows.

### Setup (once)

Windows PowerShell, from the repository root:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r ..\tests\team\api\requirements.txt
cd ..
```

macOS / Linux: same, with `source backend/.venv/bin/activate`.

No database server or running API is needed. Each test builds the Flask app
with `TestConfig` on a new in-memory SQLite database and drops it afterwards,
so there is no seed or reset step between runs.

### Run

```powershell
# 1. regenerate the test data (only needed after editing the spec)
python tests/team/api/generator/generate_cases.py

# 2. run all Area 2 tests and write the reports
python -m pytest tests/team/api -rxX

# 3. same, but fail if any API coverage criterion is below 100 %
python -m pytest tests/team/api --api-coverage-min=100
```

After a run, `reports/` holds:

- `api_coverage.md` / `.json` — path, operation, parameter, parameter value,
  content type, status class, status code and response property coverage
- `test_traceability.csv` — every test with the FR/BR ids it covers and its outcome
  (feed this into the shared traceability matrix)

If the suite says `generated/cases.json is older than spec/openapi.yaml`, run
step 1. The tests refuse to run on stale data on purpose.

### How the generator works

For every operation in the spec it builds a valid baseline body from the
`example` values, then emits one case per partition or boundary, each changing
a single field:

| Spec keyword | Cases produced |
| --- | --- |
| `required` | missing, empty string, whitespace only (if `x-trimmed`) |
| `type: string` | not a string |
| `type: integer` | not a number, boolean, null, numeric string |
| `minLength` / `maxLength` | n-1, n, n+1 characters |
| `minimum` / `maximum` | n-1, n, n+1 (or clamped values with `x-clamped`) |
| `enum` | each value, a value outside the enum, wrong case, padded value |
| `format: date` | wrong separator, impossible date, free text |
| `x-min-relative: today` | today-1, today, today+1 |
| `x-min-field: start_date` | start-1, start, start+1 |
| `x-lookup-max: 3` | 2, 3, 4 (4 passes validation, then 404) |
| `x-business-rules.balance-limit` | per leave type: allocation-1, allocation, allocation+1 working days at submission; 3, 2, 1 days left at approval |

Dates are written as tokens (`{today-1}`, `{start_date+1}`) and resolved when the
test runs, because the "no past dates" rule depends on the run date.

### Changing two constraints (viva demo)

`spec/examples/openapi.changed.yaml` changes `reason.maxLength` 500 → 300 and the
Casual allocation 12 → 10. The diff of the generated cases is saved in
`reports/constraint_change_demo.txt`. To repeat it live:

```powershell
copy tests\team\api\generated\cases.json old_cases.json
# edit spec/openapi.yaml (or copy the example over it)
python tests/team/api/generator/generate_cases.py --compare old_cases.json
python -m pytest tests/team/api -k "reason or CASUAL"
```

Prediction with the code unchanged:

| Test | Why it fails |
| --- | --- |
| `test_create_leave_request_input[...reason.BVA.maxLength+1_(301)]` | expects 422, API still allows 500 characters |
| `test_br1_balance_limit_on_submission[...CASUAL...]` (all three) | `allocated_days` is still 12; 11 days is still accepted |
| `test_br1_balance_rechecked_on_approval[...CASUAL...remaining=need-1...]` | 3 days really remain, so approval succeeds |

To make the code match: `max_length=300` for `reason` in
`backend/app/api/leaves.py`, and `"default_days": 10` for CASUAL in
`backend/app/models.py`. Then everything passes again.

For any other live change: edit the spec, regenerate, run with `--compare`, and
read the Added / Removed / Changed list. Each added or changed case id names the
test that will now behave differently.

### Known limits

- Run dates from 26 to 31 December: the `{today}` start-date cases use
  `end = today + 6`, which crosses the year and gets a different error.
- Concurrency (WK-10) is not tested here; it needs parallel clients (Area 3).
- Weakness tests are predictions from the source until the first run confirms
  them (see `reports/endpoint_weaknesses.md`).

*Source: `tests/team/api/reports/api_coverage.md`*

## API coverage

Generated by tests/team/api/support/api_coverage.py from 1427 calls.

| Criterion | Covered | Total | % |
| --- | --- | --- | --- |
| path | 9 | 9 | 100.0 |
| operation | 10 | 10 | 100.0 |
| parameter | 13 | 13 | 100.0 |
| parameter value | 6 | 6 | 100.0 |
| content type | 3 | 3 | 100.0 |
| status code class | 19 | 19 | 100.0 |
| status code | 37 | 37 | 100.0 |
| response body property | 97 | 97 | 100.0 |

### Status codes observed per operation
- GET /api/auth/me: 200, 401
- GET /api/health: 200
- GET /api/leave-balances: 200, 400, 401, 403, 404
- GET /api/leave-requests: 200, 400, 401
- GET /api/leave-requests/{id}: 200, 401, 404
- GET /api/leave-types: 200, 401
- POST /api/auth/login: 200, 400, 401, 422
- POST /api/leave-requests: 201, 400, 401, 404, 422
- POST /api/leave-requests/{id}/cancel: 200, 401, 403, 404, 409
- POST /api/leave-requests/{id}/review: 200, 400, 401, 403, 404, 409, 422

*Source: `tests/team/api/reports/endpoint_weaknesses.md`*

## Endpoint weaknesses (Area 2)

Found by reading `backend/app/api/leaves.py`, `services.py` and `utils.py` at the
baseline commit while writing the spec, then checked by the tests named below.

**Status:** WK-01 to WK-06 confirmed: all six reported `XFAIL` (no `XPASS`) in the run of
29 Nov 2026 (`python -m pytest tests/team/api -rxX`: 245 passed, 6 xfailed). WK-07 to WK-12
are observations from the source review and the generated cases.

Severity and priority use the scale in the shared test plan. Risk ids refer to `docs/team/risk_register.md`.

| Id | Endpoint | Observation | Test | Severity | Priority | Risk |
| --- | --- | --- | --- | --- | --- | --- |
| WK-01 | `GET /api/leave-balances` | `year` has no range check. Any whole number (1900, -5) is accepted and a GET creates three balance rows for that year. | `test_wk01_...` | Minor | Low | R-11 data integrity |
| WK-02 | `POST /api/leave-requests` | `Validator.integer` calls `int(value)`, so `1.9` becomes 1 and `"2"` becomes 2. A malformed client is not told about its mistake. | `test_wk02_...`, generated case `leave_type_id.EP.numeric_string` | Minor | Low | R-11 input validation |
| WK-03 | `GET /api/leave-requests` | `q` is placed into `ILIKE '%q%'` without escaping, so `%` and `_` act as wildcards. `q=%` returns every request the caller can see. | `test_wk03_...` | Minor | Low | R-05 search correctness |
| WK-04 | `POST /api/leave-requests/{id}/cancel` | A request may start today (create allows `start >= today`), but cancel refuses any request with `start <= today`, pending ones included. README says pending requests can be cancelled. | `test_wk04_...` | Major | Medium | R-02 BR3 state change |
| WK-05 | `GET /api/leave-requests` (admin) | `department` and `q` both call `query.join(User, ...)`. Using them together joins `users` twice; expected to raise a database error (HTTP 500). | `test_wk05_...` | Major | Medium | R-05 admin queue unusable with filters |
| WK-06 | `POST /api/leave-requests/{id}/review` | Approval does not look at the dates, so a pending request whose leave has already passed can still be approved and charged to the balance. Basis: our assumption that a stale request should be closed, not approved (agree this in the test basis). | `test_wk06_...` | Minor | Low | R-07 BR2/BR3 |
| WK-07 | `POST /api/auth/login` | `password` is passed through `str()`, so a number gets 401 instead of a 422 field error; `0` or `false` get 422 "Password is required". Inconsistent error contract. | generated case `login.password.EP.not_a_string` | Trivial | Low | – |
| WK-08 | All endpoints that do not call `current_user()` (e.g. `GET /api/leave-types`) | A token of a deactivated user keeps working there until it expires (12 h). `/api/auth/me` and the leave endpoints do reject it. | not automated; see `test_token_of_deactivated_user_is_401` for the endpoint that checks | Minor | Medium | R-06 access control (Area 3 security) |
| WK-09 | `POST /api/leave-requests/{id}/review` | Body validation runs before the record lookup: an unknown id with a bad body answers 422, not 404. | not automated (observation) | Trivial | Low | – |
| WK-10 | `POST /api/leave-requests` | The overlap rule is checked in Python only; there is no database constraint. Two identical submissions sent at the same moment can both pass the check and create duplicates. Sequential repeats are refused (`test_repeated_submission_is_not_duplicated`). | not automated here; candidate for the Area 3 recovery or k6 test | Major | Medium | R-04 duplicate records |
| WK-11 | `POST /api/leave-requests` | Pending requests do not reserve days, so an employee can have several pending requests that together exceed the balance. The second approval then fails (by design per README, but the employee only learns this at review time). | `test_br1_balance_rechecked_on_approval`, `test_balance_flows_between_workflows` | Minor | Low | R-01 BR1 |
| WK-12 | `GET /api/leave-requests` | `page` and `per_page` out of range are clamped silently (0 → 1, 51 → 50) rather than rejected. Documented behaviour; listed for completeness. | generated BVA cases with `expected_echo` | Trivial | Low | – |

### For each finding, before it goes in the PDF

The brief asks for root cause, severity, risk and fix per finding. Suggested fixes:

- WK-01: validate `year` against a range (e.g. joined year .. current year + 1) and stop creating rows on GET; return zeros for years without rows.
- WK-02: in `Validator.integer`, accept only `int` (not `bool`) or a string of digits.
- WK-03: escape `%`, `_` and `\` in `q` and pass `escape="\\"` to `ilike`.
- WK-04: allow cancelling pending requests regardless of date, or block creating requests that start today. Agree which with the group, then make it one PR (this is a good candidate for the "documented fix through a pull request" in Area 1).
- WK-05: join `User` once when either filter needs it.
- WK-06: refuse approval with 409 when `start_date < today`.
- WK-10: add a unique or exclusion check at the database level, or lock the user's rows during submission.


# Automated test data generation: constraint change

Source: `tests/team/api/reports/constraint_change_demo.txt`

```text
Wrote 149 cases to /tmp/changed_cases.json
   cancelLeaveRequest EP 5
   createLeaveRequest BVA 27
   createLeaveRequest EP 25
   getLeaveRequest EP 5
   listBalances EP 6
   listLeaveRequests BVA 9
   listLeaveRequests EP 26
   login BVA 3
   login EP 10
   reviewLeaveRequest BVA 15
   reviewLeaveRequest EP 18
Cases before: 149  after: 149
Added: 6
  + createLeaveRequest.CASUAL.BVA.allocation+1_(11_days) -> 422
  + createLeaveRequest.CASUAL.BVA.allocation-1_(9_days) -> 201
  + createLeaveRequest.CASUAL.BVA.allocation_(10_days) -> 201
  + createLeaveRequest.reason.BVA.maxLength+1_(301) -> 422
  + createLeaveRequest.reason.BVA.maxLength-1_(299) -> 201
  + createLeaveRequest.reason.BVA.maxLength_(300) -> 201
Removed: 6
  - createLeaveRequest.CASUAL.BVA.allocation+1_(13_days) -> 422
  - createLeaveRequest.CASUAL.BVA.allocation-1_(11_days) -> 201
  - createLeaveRequest.CASUAL.BVA.allocation_(12_days) -> 201
  - createLeaveRequest.reason.BVA.maxLength+1_(501) -> 422
  - createLeaveRequest.reason.BVA.maxLength-1_(499) -> 201
  - createLeaveRequest.reason.BVA.maxLength_(500) -> 201
Changed: 3
  ~ reviewLeaveRequest.CASUAL.BVA.remaining=need+1_(3_left)
       allocation: 12 -> 10
       value: {'prior_days': 9, 'request_days': 2} -> {'prior_days': 7, 'request_days': 2}
  ~ reviewLeaveRequest.CASUAL.BVA.remaining=need-1_(1_left)
       allocation: 12 -> 10
       value: {'prior_days': 11, 'request_days': 2} -> {'prior_days': 9, 'request_days': 2}
  ~ reviewLeaveRequest.CASUAL.BVA.remaining=need_(2_left)
       allocation: 12 -> 10
       value: {'prior_days': 10, 'request_days': 2} -> {'prior_days': 8, 'request_days': 2}
```


# Use cases

*Source: `docs/team/use_cases/UC-01.md`*

## UC-01 Apply for leave

| | |
| --- | --- |
| Actor | Employee (test account `demo@leavedesk.in`) |
| Workflow | W1 Apply for leave |
| Requirements | FR-01, FR-02, FR-03, FR-04, FR-05; rules BR1, BR4 |
| Automated in | `tests/team/e2e/specs/use-cases/uc01-apply-leave.spec.ts` |
| Screen | `/leave`, dialog "Request time off" |

### Preconditions

1. The employee is signed in.
2. The leave types and the employee's balance for the year exist (Casual 12, Sick 10, Earned 15 days a year; the balance row is created when first read).
3. For the chosen dates the employee has no pending or approved request.

### Main flow (M1)

1. The employee opens My leave and selects **Request leave**.
2. The system shows the dialog with the leave type preset to Casual.
3. The employee picks the leave type, a start date, an end date and enters a reason of at least 10 characters.
4. The system shows the working-day count (weekends are skipped).
5. The employee selects **Send request**.
6. The system validates the request, stores it as `pending`, closes the dialog and shows "Request sent. Your manager will review it shortly."

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 3 | The employee chooses another leave type (Earned). The request is stored with that type. |
| A2 | step 3 | The range runs over a weekend (Friday to Monday). Only the two weekdays count, so the request is for 2 days. |
| A3 | step 1 | The employee opens the dialog from the **Plan a break** link instead of the button. The rest is the same. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 5 | End date is before the start date | "The end date cannot be before the start date." Dialog stays open, nothing stored. |
| E2 | step 5 | Reason shorter than 10 characters | "Add a little more detail (at least 10 characters)." Nothing stored. |
| E3 | step 5 | Working days exceed the remaining balance (13 casual days against 12) | A yellow warning "needs 13 days, but you only have N days" shows while typing (N is the *current* year's balance; DEF-A3-01 records that it should use the year of the dates). After sending, the server answers "Only 12 day(s) of Casual Leave remain for <year>." Nothing stored. |
| E4 | step 5 | Dates overlap the employee's own pending or approved request | "You already have a pending or approved request that overlaps these dates." Still one request, no duplicate. |
| E5 | step 5 | Start date is in the past | "Leave cannot start in the past." (answered by the server; the form itself does not check it). Nothing stored. |

### Postconditions

| After | State |
| --- | --- |
| Success (M1, A1-A3) | One new `LeaveRequest` with status `pending`, `days` equal to the weekdays in the range. `LeaveBalance.used_days` is **unchanged** (pending requests do not reserve days). |
| Any exception (E1-E5) | No new request exists for the entered dates. `used_days` unchanged. The dialog is still open with the message visible. |

*Source: `docs/team/use_cases/UC-02.md`*

## UC-02 Review a leave request

| | |
| --- | --- |
| Actor | HR admin (test account `admin@leavedesk.in`) |
| Workflow | W2 Review leave (approve / reject) |
| Requirements | FR-07, FR-08, FR-09, FR-10; rules BR1, BR2, BR3 |
| Automated in | `tests/team/e2e/specs/use-cases/uc02-review-leave.spec.ts` |
| Screen | `/approvals`, dialog "Review leave request" |

### Preconditions

1. The admin is signed in.
2. A request by an employee exists with status `pending` (each test creates its own through the API).
3. For an approval to succeed, the employee's remaining balance for that leave type and year is at least the request's days.

### Main flow (M1)

1. The admin opens Approvals; the Pending tab lists requests, newest first.
2. The admin finds the request (search by employee or reason) and selects **Review**.
3. The system shows the dialog: dates, working days, reason and the employee's balance with what remains after approval.
4. The admin enters a decision note (optional for approval).
5. The admin selects **Approve**.
6. The system sets the status to `approved`, stores reviewer, time and note, adds the days to `used_days`, closes the dialog and shows "<Name>'s request was approved."

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 4 | The admin leaves the note empty and approves. The request is approved with no note. |
| A2 | step 5 | The admin writes a note and selects **Reject**. Status becomes `rejected`, the note is stored, `used_days` does not change. |
| A3 | step 6 | After the decision, the request is no longer in the Pending tab and appears in the Approved tab. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 5 | Reject with an empty note | "Add a short note before rejecting this request." The request stays pending. |
| E2 | step 5 | The employee's remaining days are fewer than the request needs (two pending requests of 8 days, the first already approved) | The server refuses with "This request exceeds the available balance." shown in the dialog. Request stays pending, `used_days` unchanged. (The dialog should also warn and disable **Approve** before the click, as it does for requests in the current year; for other years it does not: DEF-A3-01, test `UC-02-D1`.) |
| E3 | step 5 | The request was already decided or cancelled while the dialog was open | "Only pending requests can be reviewed." Status is whatever the other action set; `used_days` unchanged. |
| E4 | step 5 | The admin reviews their own request | "You cannot review your own leave request." Request stays pending. |

### Postconditions

| After | State |
| --- | --- |
| M1, A1 | `status = approved`, `reviewed_by` = admin, `reviewed_at` set, `review_note` as entered, `used_days` increased by the request's days exactly once. |
| A2 | `status = rejected`, note stored, `used_days` unchanged. |
| E1-E4 | The request keeps its previous status; `used_days` is unchanged; the dialog shows the message. |

*Source: `docs/team/use_cases/UC-03.md`*

## UC-03 Cancel leave

| | |
| --- | --- |
| Actor | Employee (test account `demo@leavedesk.in`) |
| Workflow | Cancel (part of W1/W2 state changes) |
| Requirements | FR-11; rule BR3 |
| Automated in | `tests/team/e2e/specs/use-cases/uc03-cancel-leave.spec.ts` |
| Screen | `/leave`, dialog "Leave request", confirmation "Cancel this leave request?" |

### Preconditions

1. The employee is signed in.
2. The employee has a request that is `pending`, or `approved` and starting after today.

### Main flow (M1)

1. The employee opens My leave and selects **View** on a pending request.
2. The system shows the request with a **Cancel request** button.
3. The employee selects **Cancel request**; the system asks for confirmation.
4. The employee selects **Yes, cancel request**.
5. The system sets the status to `cancelled` and shows "Request withdrawn. You can apply again any time."

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 1 | The request is approved and has not started. After confirming, the days return to the balance (`used_days` decreases) and the message is "Request cancelled. Those days are back in your balance." |
| A2 | step 4 | The employee selects **Keep it**. The dialog closes and nothing changes. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 2 | The leave has already started or ended | No **Cancel request** button is shown. A direct API call is refused with 409 "Leave that has already started cannot be cancelled." Status unchanged. |
| E2 | step 2 | The request is rejected (or already cancelled) | No cancel button; the API answers 409. Status unchanged. |

### Postconditions

| After | State |
| --- | --- |
| M1 | `status = cancelled`; `used_days` unchanged (a pending request never reserved days). |
| A1 | `status = cancelled`; `used_days` reduced by the request's days (never below zero). |
| A2, E1, E2 | Status and `used_days` unchanged. |

Known behaviour found while reading the source (not a test flow): a request that starts today can be created but, pending or not, cannot be cancelled (weakness WK-04 in `tests/team/api/reports/endpoint_weaknesses.md`).

*Source: `docs/team/use_cases/UC-04.md`*

## UC-04 View leave balances

| | |
| --- | --- |
| Actor | Employee (test accounts `demo@leavedesk.in`, `rohan.iyer@leavedesk.in`) |
| Owner | Shahzad (flows rewritten on 29 Nov so they match the API and UI; see `tests/team/handoff/shahzad-remaining.md`) |
| Workflow | Reads the shared record written by W2 Review leave (`LeaveBalance.used_days`) |
| Requirements | FR-06, FR-07 (read-back), FR-12; rule BR1 (the remaining balance is the limit W1 checks against) |
| Automated in | `tests/team/e2e/specs/use-cases/uc04-view-balances.spec.ts` |
| Screens | `/` (dashboard, "Leave balances" cards and the "Days left" total), `/leave` ("Leave balance summary" strip) |

### Preconditions

1. The employee is signed in with a valid token.
2. The leave types exist (Casual 12, Sick 10, Earned 15 days a year). The balance rows for the current year are created on the first read if they are missing.

### Main flow (M1)

1. The employee opens the dashboard.
2. The system loads `GET /api/dashboard` and shows one card per leave type for the current year: days left, days used and days allocated.
3. The system shows the total days left across the three types in the header ("Days left in <year>").
4. The employee reads the cards.

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 1 | The employee opens **My leave** instead. The "Leave balance summary" strip shows the same remaining and allocated days for each type. |
| A2 | step 1 | An admin has just approved one of the employee's requests in the current year. After reloading, the card for that type shows the days left reduced and the days used increased by the request's days, and the header total drops by the same amount. |
| A3 | step 1 | An admin has approved a request that falls in **next** year. The current year's cards do not change; the next year's balance (read with `?year=`) shows the used days. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 2 | The stored token is no longer accepted (expired or invalid) | The API answers 401; the client removes the token and sends the browser to `/login`. No balances are shown. |
| E2 | step 2 | The dashboard request fails (server error) | "We hit a snag" with the server message and a **Try again** button. Selecting it after the server recovers shows the cards. |
| E3 | step 2 | The employee asks for another employee's balance (`GET /api/leave-balances?user_id=<other>`) | 403 "You can only view your own leave balances." Nothing about the other employee is returned. |

### Postconditions

| After | State |
| --- | --- |
| M1, A1 | No record changes, apart from balance rows created on first read for a year that had none. The numbers on screen equal `GET /api/leave-balances` for the current year. |
| A2 | `used_days` for that type and year equals the previous value plus the approved request's days; `remaining_days` = allocated - used. |
| A3 | Current-year `used_days` unchanged; next-year `used_days` increased by the approved days. |
| E1 | `leavedesk.token` removed from local storage; the user is on `/login`. |
| E2, E3 | No record changes. |

*Source: `docs/team/use_cases/UC-05.md`*

## UC-05 Browse the team directory

| | |
| --- | --- |
| Actor | Admin (test account `admin@leavedesk.in`) |
| Owner | Shahzad (flows rewritten on 29 Nov so they match the API and UI; see `tests/team/handoff/shahzad-remaining.md`) |
| Workflow | Reads the shared records of both workflows: `LeaveBalance.used_days` (written by W2) and pending `LeaveRequest.status` (created by W1) |
| Requirements | FR-06 (balances read for each employee), FR-01 (pending count follows new requests), FR-12; the directory has no FR of its own and is derived from the README feature "Team directory with per-person balances, availability, and next booked leave" |
| Automated in | `tests/team/e2e/specs/use-cases/uc05-team-directory.spec.ts` |
| Screen | `/team` |

### Preconditions

1. The admin is signed in.
2. Active employees exist (the seed has nine, in six departments).

### Main flow (M1)

1. The admin opens **Team**.
2. The system loads `GET /api/team` and shows the summary (people, away today, pending requests, departments) and one card per active employee with their current-year balances, pending count, approved days and next leave.
3. The admin reads the cards.

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 3 | The admin types part of a name in "Search the team". Only matching employees are shown. |
| A2 | step 3 | The admin selects a department tab. Only employees of that department are shown; "All departments" shows everyone again. |
| A3 | step 1 | An employee has just submitted a new request. The employee's card and the summary show one more pending request. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 3 | The search matches nobody | Empty state "No one matches that" with **Clear filters**; selecting it shows all employees again. |
| E2 | step 2 | The directory request fails (server error) | "We hit a snag" with **Try again**; selecting it after the server recovers shows the directory. |
| E3 | step 3 | An employee registered without a department | The system lists a department "Unassigned". Expected: selecting it shows that employee. Observed: it shows nobody, because the tab compares the label "Unassigned" with an empty department (WK-13, `docs/team/defects.md`). Automated as an expected failure. |

### Postconditions

| After | State |
| --- | --- |
| All flows | The directory is read-only: no request or balance changes (balance rows for the current year may be created on first read). |
| M1 | The balances on each card equal `GET /api/leave-balances?user_id=<id>` for the current year. |
| A3 | The pending count equals the number of that employee's pending requests in `GET /api/leave-requests`. |

*Source: `docs/team/use_cases/UC-06.md`*

## UC-06 Admin reviews the company dashboard

| | |
| --- | --- |
| Actor | Admin (test account `admin@leavedesk.in`) |
| Owner | Moez |
| Workflow | Reads the shared records of both workflows: pending `LeaveRequest.status` (created by W1) and approved days (written by W2) |
| Requirements | FR-01 (pending count follows new requests), FR-07 (approved days follow approvals), FR-10 (admin-only view), FR-12 |
| Automated in | `tests/team/e2e/specs/use-cases/uc06-admin-dashboard.spec.ts` |
| Screen | `/` signed in as admin ("Company leave summary", "Waiting for a decision", "Recent decisions") |

### Preconditions

1. The admin is signed in.
2. Active employees and leave requests exist (seed data).

### Main flow (M1)

1. The admin opens the dashboard.
2. The system loads `GET /api/dashboard` and shows the summary cards: People (active employees), Pending (requests awaiting review), Away today, Approved days (booked in the current year).
3. The header states how many requests are waiting.
4. The admin reads the summary and the "Waiting for a decision" list.

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 1 | An employee has just submitted a request. The Pending card and the header show one more request. |
| A2 | step 1 | The admin has just approved a one-day request in the current year. The Approved days card shows one more day and the request's employee is listed under "Recent decisions". |
| A3 | step 4 | The admin selects **Open queue** and lands on the approval queue (`/approvals`). |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 2 | The dashboard request fails (server error) | "We hit a snag" with the server message and **Try again**; after the server recovers, Try again shows the summary. |
| E2 | step 4 | No request is pending | "All caught up — There are no pending leave requests right now." and the header says the approval queue is clear. (Simulated by answering the dashboard call with no pending requests.) |
| E3 | step 1 | An employee opens `/` | The employee dashboard is shown instead; the company summary is not rendered and `GET /api/dashboard` answers with `role: employee` and no company figures. |

### Postconditions

| After | State |
| --- | --- |
| All flows | The dashboard is read-only; no record changes. |
| M1 | The four figures equal `stats` in `GET /api/dashboard`; People equals the count in `GET /api/team`. |
| A1 | Pending equals the previous value + 1 and equals the number of pending requests in `GET /api/leave-requests?status=pending` (admin). |
| A2 | `approved_days` equals the previous value + 1. |

*Source: `docs/team/use_cases/UC-07.md`*

## UC-07 Register an employee account

| | |
| --- | --- |
| Actor | New employee (not signed in) |
| Owner | Moez |
| Workflow | Creates the user and the balance rows that W1 reads (`LeaveBalance` for the current year) |
| Requirements | FR-12 (the new account gets a token and only its own data), FR-06 (balances exist from the start); rule BR1 (allocations Casual 12, Sick 10, Earned 15) |
| Automated in | `tests/team/e2e/specs/use-cases/uc07-register-account.spec.ts` |
| Screen | `/register` ("Join your team on LeaveDesk") |

### Preconditions

1. The visitor is not signed in.
2. No account exists for the email they will use.

### Main flow (M1)

1. The visitor opens `/register`.
2. The visitor enters full name, work email, a password of at least 8 characters, department and job title.
3. The visitor selects **Create account**.
4. The system creates an employee account, signs the visitor in and shows the employee dashboard greeting them by first name.

### Alternative flows

| Id | Branches at | Flow |
| --- | --- | --- |
| A1 | step 2 | The visitor leaves the optional department and job title empty. The account is created with no department. |
| A2 | step 1 | The visitor starts on `/login` and selects **Create an account**. The rest is the same. |

### Exception flows

| Id | Branches at | Condition | System response |
| --- | --- | --- | --- |
| E1 | step 3 | Name empty, email not an email address, password under 8 characters | Field errors "Tell us your full name.", "Enter a valid work email.", "Use at least 8 characters." Nothing is sent to the server; no account. |
| E2 | step 3 | The email already belongs to an account | "An account with this email already exists." (409). The existing account is unchanged. |
| E3 | step 3 | The email differs from an existing one only in letter case (`DEMO@LEAVEDESK.IN`) | Same 409 answer: emails are stored in lower case, so no second account. |

### Postconditions

| After | State |
| --- | --- |
| M1, A1, A2 | One new user with role `employee`; the stored token is valid (`GET /api/auth/me` returns the new user); current-year balances exist with allocations 12 / 10 / 15 and 0 used. A1: `department` is null. |
| E1-E3 | No new user; the visitor stays on `/register` with the message visible. For E2 and E3 the existing account still signs in with its own password. |


# Usability and accessibility

*Source: `docs/team/accessibility.md`*

## Usability and accessibility (Area 3)

Tools: axe-core 4.14.1 through `@axe-core/playwright` (tags `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`, `wcag22aa`, `best-practice`) and Lighthouse 12.8.2 (accessibility, best practices,
SEO, desktop preset), both on the production build of the app, signed in, same seeded data.
Raw reports: `tests/team/e2e/reports/axe/{before,after}/*.json` and
`tests/team/e2e/reports/lighthouse/{before,after}/*.html|json`. The tables with all numbers are in
[accessibility_before_after.md](accessibility_before_after.md).

Key screen of each use case:

| Use case | Screen scanned |
| --- | --- |
| UC-01 apply, UC-03 cancel | My leave (`/leave`), apply dialog, request detail dialog |
| UC-02 review | Approvals (`/approvals`), review dialog |
| (entry point) | Login (`/login`) |

### 1. Task and keyboard tests

| Test | What it proves | Result |
| --- | --- | --- |
| U-01 | W1 task from the login form to a stored request. 13 casual days are refused with "Only 12 day(s) of Casual Leave remain for 2029." and the hint "Try a shorter range or another leave type"; the end date is corrected to 5 days, the screen shows "Request sent. Your manager will review it shortly.", and the API holds one pending request of 5 days | pass |
| U-02 | W2 task: admin opens the queue, sees the balance context, approves, sees "<name>'s request was approved." | pass |
| U-03 | Keyboard only: focus order is Leave type, Start date, End date, Reason, Cancel, Send request; typing the form and pressing Enter on "Send request" stores the request | pass. Note: the Cancel button sits between Reason and Send request in the page order, so the submit button is the sixth stop, not the fifth |
| U-04 | Focus moves into the dialog when it opens | failed on the original build, pass after the fix |
| U-05 | Tab stays inside the dialog | failed on the original build, pass after the fix |

The pre-fix run is saved in `tests/team/e2e/reports/logs/run1_before_fix_use-cases_usability_security.txt`.

One more usability finding came from the use case tests: the balance hint in the Apply and Review
dialogs uses the current year's balance, not the balance of the year of the chosen dates (DEF-A3-01
in [defects_area3.md](defects_area3.md)).

### 2. Merged findings (an issue found by both tools is counted once)

| Id | Issue | Found by | Element | User impact | Proposed fix | Severity |
| --- | --- | --- | --- | --- | --- | --- |
| A11Y-01 | Text contrast below 4.5:1 | **axe and Lighthouse** (counted once) | `.filter-tab` (status tabs, 3.68:1), `.status--cancelled` badge (4.3:1), `.leave-preview__copy > span` (4.09:1), `.quote-block > span`, `.review-person` text (4.09:1), avatar initials (3.7:1; 1.4:1 on the login panel), login `.demo-box__copy > span` (4.09:1) | People with low vision or in bright light cannot read the tab labels, hints and badges | Darken the `--muted` text token from `#6f7484` to `#5d6373` (4.7:1 to 5.9:1 on the cream surfaces) and the cancelled badge text to `#575349` (6.2:1); avatar and login colours separately | Serious (axe) |
| A11Y-04 | Table header cell without text | axe only | `th[aria-label="Actions"]` on My leave and Approvals | A screen reader reads an empty column header | Put "Actions" in a visually hidden span inside the `th` | Minor |
| A11Y-05 | `robots.txt` not valid | Lighthouse only | `/robots.txt` returned the app's HTML | Search crawlers get an invalid file (SEO 91) | Add `frontend/public/robots.txt` | Low |
| A11Y-02 | Dialog does not receive focus when opened | keyboard test U-04 (neither tool) | `Modal.jsx` | A keyboard or screen-reader user stays on the page behind the dialog and has to Tab through it to reach the form | Move focus to the first field when the dialog opens | Major |
| A11Y-03 | Focus is not trapped and not restored | keyboard test U-05 (neither tool) | `Modal.jsx` (`aria-modal="true"` but Tab leaves) | Tab walks through content the dialog is supposed to hide; closing loses the user's place | Keep Tab and Shift+Tab inside, restore focus to the opener on close | Major |
| A11Y-06 | Errors are `role="status"` and not tied to fields | source review | `InlineAlert.jsx`, field errors in `ApplyLeaveModal.jsx` | Error text is announced politely and field errors are not linked to their inputs | Use `role="alert"` for errors, `aria-invalid` and `aria-describedby` on inputs | Minor (open) |

Total distinct issues: 6 (1 found by both tools, 1 by axe only, 1 by Lighthouse only, 2 by the keyboard
tests only, 1 by source review). Lighthouse's accessibility audit and axe-core use the same rule engine
for contrast, which is why that issue appears in both.

### 3. The fix (My leave screen and its dialogs)

Files: `frontend/src/styles.css` (token `--muted`, `.status--cancelled`, `.sr-only`),
`frontend/src/pages/MyLeavePage.jsx` (header cell), `frontend/src/components/Modal.jsx` (focus
management), `frontend/public/robots.txt`.

Because the contrast problem sits in one colour token, darkening the token improved every screen,
not only My leave. The screen chosen for the before-and-after comparison is My leave with the apply
and request-detail dialogs.

**Result (axe elements flagged / Lighthouse accessibility score)**

| Screen | axe before | axe after | Lighthouse before | Lighthouse after |
| --- | --- | --- | --- | --- |
| My leave | 6 | **0** | 96 | **100** |
| Apply dialog | 7 | **0** | 97 | 100 |
| Request detail dialog | 12 | **0** | (not a Lighthouse page) | |
| Approvals | 11 | 1 (empty header, not fixed on this page) | 96 | 100 |
| Review dialog | 16 | 2 | | |
| Login | 3 | 2 (avatar colours) | 95 | 95 |

Lighthouse SEO went from 91 to 100 on every page (robots.txt). Best practices stayed at 100.

Remaining, not fixed in this change: the empty header on Approvals, avatar initials colours and the
login demo-box text (same pattern, a follow-up), and A11Y-06.

### 4. How to reproduce

```powershell
cd tests\team\e2e
$env:AXE_PHASE="after"; npx playwright test --project=accessibility
node lighthouse-run.mjs after
node scripts\compare-a11y.mjs
```

*Source: `docs/team/accessibility_before_after.md`*

## Accessibility: before and after the fix

Generated by `tests/team/e2e/scripts/compare-a11y.mjs`. Same machine, same seeded data, production build of the app.

axe-core 4.14.1 (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice) and Lighthouse 12.8.2 (accessibility, best practices, SEO, desktop preset).

### axe-core violations

| Screen | Before: rules / elements | After: rules / elements | Rules before | Rules after |
| --- | --- | --- | --- | --- |
| apply-dialog | 2 / 7 | 0 / 0 | color-contrast(6), empty-table-header(1) | none |
| approvals | 2 / 11 | 1 / 1 | color-contrast(10), empty-table-header(1) | empty-table-header(1) |
| login | 1 / 3 | 1 / 2 | color-contrast(3) | color-contrast(2) |
| my-leave | 2 / 6 | 0 / 0 | color-contrast(5), empty-table-header(1) | none |
| request-detail-dialog | 2 / 12 | 0 / 0 | color-contrast(11), empty-table-header(1) | none |
| review-dialog | 2 / 16 | 2 / 2 | color-contrast(15), empty-table-header(1) | color-contrast(1), empty-table-header(1) |

### Lighthouse scores

| Screen | Accessibility before | after | Best practices before | after | SEO before | after |
| --- | --- | --- | --- | --- | --- | --- |
| login | 95 | 95 | 100 | 100 | 91 | 100 |
| my-leave | 96 | 100 | 100 | 100 | 91 | 100 |
| apply-dialog | 97 | 100 | 100 | 100 | 91 | 100 |
| approvals | 96 | 100 | 100 | 100 | 91 | 100 |

### Lighthouse audits still failing

- **login** before: color-contrast, robots-txt; after: color-contrast
- **my-leave** before: color-contrast, robots-txt; after: none
- **apply-dialog** before: color-contrast, robots-txt; after: none
- **approvals** before: color-contrast, robots-txt; after: none


# Defensive security

*Source: `docs/team/security.md`*

## Defensive security assessment (Area 3)

Scope: the team's local copy of LeaveDesk, synthetic data, seeded test accounts, no
production systems. Methods: source review, normal use through Playwright, ZAP in
**passive** mode (it only reads the traffic the tests produce), and dependency audits.
No active scanning, fuzzing or attack traffic was used.

Related files: [access_matrix.md](access_matrix.md) (expected decisions),
[access_results.md](access_results.md) (observed results with evidence),
[defects_area3.md](defects_area3.md) (all findings with severity and fix).

### 1. Attack surface

| Surface | Detail |
| --- | --- |
| Browser routes | `/login`, `/register`, `/`, `/leave`, `/approvals` (admin), `/team` (admin) |
| API | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `GET /api/leave-types`, `GET /api/leave-balances`, `GET/POST /api/leave-requests`, `GET /api/leave-requests/{id}`, `POST .../cancel`, `POST .../review`, `GET /api/dashboard`, `GET /api/team`, `GET /api/health` |
| Session | JWT bearer token (HS256, 12 h) kept in `localStorage`; no cookies are set |
| Data | `User` (password hashes), `LeaveBalance.used_days`, `LeaveRequest` (reason text, status, reviewer note) |
| Roles | `employee`, `admin`; role is read from the database on each protected call |

### 2. Access decisions (6 marks: role checks)

Thirteen decisions were verified with Playwright (7 denied, 1 hidden as 404, 3 allowed,
2 unauthenticated); results and evidence files are in
[access_results.md](access_results.md). Highlights:

- An employee calling the review endpoint directly is refused with 403 and the request
  stays pending (AC-03). The UI redirect is not the control; the server checks the role.
- An admin cannot approve their own request (AC-05, 403).
- A request of another employee is invisible: 404, not 403, and none of its data in the
  body (AC-06).
- No token: 401 on the API (AC-12) and redirect to `/login` in the browser (AC-11).

### 3. Controls reviewed against the source

| Control | Observation | Corroborated by | Result |
| --- | --- | --- | --- |
| Role checks | `review_leave_request` checks `reviewer.is_admin`, then status, then `user_id != reviewer.id`; `/api/team` uses `@admin_required()`; cancel checks ownership. Role comes from the database, not from the token. | `backend/app/api/leaves.py`, `utils.py`; AC-03, AC-05, AC-08, AC-10 | Verified |
| Object-level access | `get_request_or_404` answers 404 for another employee's request; `list_balances` refuses another `user_id` with 403 | `leaves.py`; AC-06, AC-09 | Verified |
| Session storage | The JWT is kept in `localStorage`, which any script in the page can read. No cookie is used, so cookie attributes (`HttpOnly`, `Secure`, `SameSite`) do not apply and CSRF is not a risk for this design. No XSS sink exists in `frontend/src` (no `dangerouslySetInnerHTML`, `innerHTML`, `eval`), React escapes text. | `frontend/src/api/client.js`, grep of `src` | Finding SEC-01 (minor): exposure if XSS is ever introduced |
| Token validity | Expired token gives 401 "Your session has expired"; a deactivated user's token is refused by `/api/auth/me` and the leave endpoints but **not** by `GET /api/leave-types` (and any endpoint that never calls `current_user()`) | `tests/team/security/test_token_of_deactivated_user.py` | Finding SEC-03 (WK-08) |
| CORS | Only `http://localhost:5173` (from `CORS_ORIGINS`), no credentials | `backend/app/config.py`, `__init__.py` | Verified (a deployment must set the real origin) |
| Password storage | `werkzeug.security.generate_password_hash` / `check_password_hash` (salted hash); login answers the same 401 for unknown email and wrong password | `models.py`, `auth.py` | Verified |
| Input handling | All queries go through SQLAlchemy with bound parameters; `q` is bound into `ILIKE` (wildcards are not escaped: WK-03, a correctness issue, not injection) | `leaves.py` | Verified (no injection path found) |
| Brute force | No rate limit or lockout on `POST /api/auth/login` | `auth.py`, no limiter in `backend/app` | Finding SEC-04 |
| Secrets | `JWT_SECRET_KEY` defaults to a fixed development string if no environment variable is set | `config.py` | Finding SEC-05 |
| Security headers | None of CSP, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, HSTS is set by the API or the UI server; `Server` discloses `Werkzeug/3.1.9 Python/3.12.10` | ZAP (section 4), `PC-01` | Findings SEC-02, SEC-08 |

### 4. OWASP ZAP passive scan

**Setup.** OWASP ZAP 2.17.0 (Docker image `ghcr.io/zaproxy/zaproxy:stable`, digest
`sha256:9624669db72f54d86c4b46a7064518bd9bf79d8c61a4c31befa9923489f328af`) in daemon mode, bound to
`127.0.0.1:8080`. **Only the passive scanner ran**: no spider, no active scan, no fuzzing. The Playwright
browser was started with `proxy: http://127.0.0.1:8080` (`ZAP_PROXY`) so every request of the tests passed through
ZAP, and ZAP only read the traffic.

Tests that ran through the proxy (all 8 passed) cover both workflows: W1 `UC-01-M1`, `UC-01-E3`, `U-01`;
W2 `UC-02-M1`, `UC-02-A2`, `U-02`, `AC-04`; and `AC-11` (no session). The UI was the production build,
reached as `http://host.docker.internal:5173`; the API calls of the tests also went through the UI's `/api`
proxy, so ZAP saw both. ZAP recorded **37 URLs** (every API endpoint of both workflows, including `/auth/login`,
`/leave-requests`, `/leave-requests/{id}/review` and `/cancel`).

Command used (also in `tests/team/e2e/README.md`):

```powershell
docker run -d --name zap -p 127.0.0.1:8080:8080 ghcr.io/zaproxy/zaproxy:stable zap.sh -daemon -host 0.0.0.0 -port 8080 -config api.disablekey=true -config "api.addrs.addr.name=.*" -config api.addrs.addr.regex=true
$env:ZAP_PROXY="http://127.0.0.1:8080"; $env:UI_URL="http://host.docker.internal:5173"; $env:API_URL="http://host.docker.internal:5173"
npx playwright test --project=use-cases --project=usability --project=security -g "UC-01-M1|UC-02-M1|U-01|U-02|AC-04"
```

(The UI server was started with `--host 0.0.0.0` and `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=host.docker.internal`
only for this run so the container could reach it, and was restarted on localhost afterwards.)

**Result:** 82 alerts, **0 High, 9 Medium, 63 Low, 10 Informational**, in 9 distinct kinds. Raw export:
`tests/team/security/reports/zap/` (`alerts.json`, `alerts_summary.json`, `urls.json`, `zap_passive_report.html`).

| ZAP alert | Risk | Instances | Affected component | Evidence | Likely impact | Recommended correction | Id |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Content Security Policy (CSP) Header Not Set | Medium | 3 (every HTML page) | UI server (Vite preview here; any static host in production) | no `Content-Security-Policy` header on `/login`, `/leave`, `/approvals` | if a script is ever injected nothing limits what it can load or read (the token is in `localStorage`) | send a CSP such as `default-src 'self'; style-src 'self' fonts.googleapis.com; font-src fonts.gstatic.com` | SEC-02 |
| Missing Anti-clickjacking Header | Medium | 3 | same | no `X-Frame-Options` and no `frame-ancestors` | the pages can be framed by another site (clickjacking on Approve / Reject) | `Content-Security-Policy: frame-ancestors 'none'` (or `X-Frame-Options: DENY`) | SEC-02 |
| Sub Resource Integrity Attribute Missing | Medium | 3 | `frontend/index.html`, `<link href="https://fonts.googleapis.com/css2?...">` | stylesheet loaded from a third party without `integrity` | a compromised or changed third-party stylesheet is trusted blindly; every page load also tells Google who loaded the page | self-host the two fonts (and drop the third-party link); SRI cannot be used here because Google serves different CSS per browser | SEC-07 |
| X-Content-Type-Options Header Missing | Low | 34 | API (Flask) and UI server | no `X-Content-Type-Options: nosniff` on API JSON and on assets | a browser may guess the type of a response; low here because API replies are JSON | set `X-Content-Type-Options: nosniff` in an `after_request` handler and on the static host | SEC-02 |
| Server Leaks Version Information via "Server" Header | Low | 29 | API (Werkzeug) | `Server: Werkzeug/3.1.9 Python/3.12.10` on every API response | tells an attacker the exact framework and Python version to look up known issues for | remove or generalise the header at the reverse proxy; the development server should not be exposed at all | SEC-08 |
| Information Disclosure - Sensitive Information in URL | Informational | 1 | `GET /api/leave-balances?user_id=3` | numeric `user_id` in a query string | none: the value is an internal id, not a secret, and the server checks who may ask (AC-09 returns 403 for an employee) | none needed; the finding is a false positive | - |
| Authentication Request Identified | Informational | 4 | `POST /api/auth/login` | form fields `email`, `password` | ZAP notes where authentication happens; no issue | none | - |
| Session Management Response Identified | Informational | 2 | `POST /api/auth/login` response | JSON field `access_token` | confirms the session token is returned in the body (not in a cookie), as in the source review | none; see SEC-01 for where it is stored | SEC-01 |
| Modern Web Application | Informational | 3 | UI | single-page app with a module script | ZAP notes that its crawler would need the AJAX spider; irrelevant for a passive run | none | - |

What ZAP did **not** report: any cookie issue (there are no cookies), any High alert, any error in the
workflows. This agrees with the Playwright passive checks `PC-01` / `PC-02`
(`tests/team/e2e/reports/security/passive_headers.json`, `passive_cors.json`): none of the five security
headers present, no `Set-Cookie`, the token is the only `localStorage` key, and a foreign `Origin` receives no
`Access-Control-Allow-Origin` while `http://localhost:5173` does.

### 5. Dependency audit

Run on 24 Nov 2026. Raw output: `tests/team/security/reports/`.

**Python** (`pip-audit` 2.10.1, `pip-audit -r backend_installed_versions.txt --no-deps --disable-pip`):
57 packages and exact versions checked (list in `backend_installed_versions.txt`), including the
runtime ones: Flask 3.1.3, Werkzeug 3.1.9, Flask-SQLAlchemy 3.1.1, SQLAlchemy 2.1.9,
Flask-JWT-Extended 4.7.4, PyJWT 2.15.1, Flask-Cors 6.0.5, PyMySQL 1.2.4, python-dotenv 1.2.4,
itsdangerous 2.2.0, Jinja2 3.1.6, MarkupSafe 3.0.4, click 8.5.1, blinker 1.9.0.
**Result: No known vulnerabilities found.** This is a verified control: no action needed.
(The list also contains the test and audit tools installed in the same virtual environment.)

**JavaScript** (`npm audit --json` in `frontend`, npm registry advisory data): 145
installed packages (37 production, 109 development) checked, among them react 18.3.1,
react-dom 18.3.1, react-router-dom 6.30.6, axios 1.21.0, lucide-react 0.468.0, vite 6.4.5,
@vitejs/plugin-react 4.7.0. **Result: 2 moderate, 0 high, 0 critical**, both through the same package:

| Component | Evidence | Likely impact here | Recommended correction |
| --- | --- | --- | --- |
| `react-router` (via `react-router-dom` 6.30.6) | GHSA-wrjc-x8rr-h8h6: open redirect through a backslash in `<Link>` / `useNavigate` | Low. The app only navigates to fixed internal paths; no redirect target comes from user input | Upgrade to `react-router-dom` 7.18 or later (major version, needs a regression run of the UI tests) |
| `react-router` | GHSA-337j-9hxr-rhxg: arbitrary constructor injection in `deserializeErrors()` during server-side-rendering hydration | None today: the app is a client-side single-page app with no SSR | Same upgrade |

### 6. Summary

| Id | Finding | Severity |
| --- | --- | --- |
| SEC-01 | Token in `localStorage` | Minor |
| SEC-02 | No security headers (CSP, anti-clickjacking, nosniff): ZAP Medium x2, Low x1 | Major |
| SEC-03 | Deactivated user's token works on `/api/leave-types` (WK-08) | Minor |
| SEC-04 | No login rate limit | Major |
| SEC-05 | Default JWT secret | Major |
| SEC-06 | react-router advisories | Minor |
| SEC-07 | Google Fonts stylesheet loaded from a third party without integrity (ZAP Medium) | Minor |
| SEC-08 | `Server` header discloses framework and Python version (ZAP Low) | Low |

Verified controls with no finding: role checks on review, cancel, balances and team endpoints;
hidden foreign requests (404); 401 without token; salted password hashing; parameterised queries;
restricted CORS; no vulnerable Python packages.

*Source: `docs/team/access_matrix.md`*

## Access matrix (Area 3, defensive security)

Local copy of LeaveDesk, synthetic data and test accounts only. Roles:

- **employee** - `demo@leavedesk.in` (and `rohan.iyer@leavedesk.in` as "another employee")
- **admin** - `admin@leavedesk.in` (HR admin)
- **anonymous** - no session

### 1. Routes and data in the two workflows

| Workflow | Browser route | API endpoint | Data read or changed |
| --- | --- | --- | --- |
| W1 Apply | `/leave` (dialog "Request time off") | `GET /api/leave-types`, `GET /api/leave-balances`, `POST /api/leave-requests`, `GET /api/leave-requests` | reads `LeaveType`, `LeaveBalance`; creates `LeaveRequest` (pending) |
| W2 Review | `/approvals` (dialog "Review leave request") | `GET /api/leave-requests`, `GET /api/leave-balances?user_id=`, `POST /api/leave-requests/{id}/review` | reads `LeaveRequest`, `LeaveBalance`; changes `LeaveRequest.status`, `LeaveBalance.used_days` |
| Cancel | `/leave` (dialog "Leave request") | `POST /api/leave-requests/{id}/cancel` | changes `LeaveRequest.status`, `LeaveBalance.used_days` |
| Session | `/login`, all routes | `POST /api/auth/login`, `GET /api/auth/me` | reads `User`; JWT kept in `localStorage` (`leavedesk.token`) |
| Directory | `/team` | `GET /api/team` | reads all users and balances (admin only) |

### 2. Expected decisions

| Id | Role | Action | Expected | Source of the rule |
| --- | --- | --- | --- | --- |
| AC-01 | employee | open `/approvals` | denied: redirected to `/` | `AdminOnly` in `frontend/src/App.jsx` |
| AC-02 | employee | open `/team` | denied: redirected to `/` | `AdminOnly` in `frontend/src/App.jsx` |
| AC-03 | employee | `POST /api/leave-requests/{id}/review` | denied: 403 | `review_leave_request`, `reviewer.is_admin` |
| AC-04 | admin | approve another employee's pending request | allowed: status `approved` | `review_leave_request` |
| AC-05 | admin | approve their own request | denied: 403 | `leave_request.user_id == reviewer.id` |
| AC-06 | employee | `GET /api/leave-requests/{id}` of another employee | hidden: 404 | `get_request_or_404` |
| AC-07 | employee | cancel own pending request | allowed: 200, `cancelled` | `cancel_leave_request` |
| AC-08 | employee | cancel another employee's request | denied: 403 | `cancel_leave_request`, owner check |
| AC-09 | employee | `GET /api/leave-balances?user_id=<other>` | denied: 403 | `list_balances` |
| AC-10 | employee | `GET /api/team` | denied: 403 | `@admin_required()` in `dashboard.py` |
| AC-11 | anonymous | open `/leave` | denied: redirected to `/login` | `Protected` in `App.jsx` |
| AC-12 | anonymous | `GET /api/leave-requests` | denied: 401 | `@jwt_required()` |
| AC-13 | admin | open `/approvals` | allowed | `AdminOnly` |

Allowed actions: AC-04, AC-07, AC-13. Denied or hidden actions: all others.

### 3. How each decision is verified

`tests/team/e2e/specs/security/access-control.spec.ts` runs every row through
Playwright (browser for the route checks, the API request fixture for the
endpoint checks). Each test records role, action, expected, observed and an
evidence file (screenshot or the saved HTTP reply) in
`tests/team/e2e/reports/access/`. The observed results are in
[access_results.md](access_results.md).

The UI redirect is a convenience, not the control: the endpoint checks
(AC-03, AC-05, AC-08, AC-09, AC-10) show the server enforces the same rules
without the UI.

*Source: `docs/team/access_results.md`*

## Access check results

Generated by `tests/team/e2e/scripts/render-reports.mjs` from `reports/access/checks.json`,
which the tests in `tests/team/e2e/specs/security/access-control.spec.ts` write when they run.

| Id | Role | Action | Expected | Observed | Result | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| AC-01 | employee | open /approvals in the browser | denied (redirect to /) | URL is /, no Approvals link in the menu | pass | `tests/team/e2e/reports/access/evidence/AC-01.png` |
| AC-02 | employee | open /team in the browser | denied (redirect to /) | URL is / | pass | `tests/team/e2e/reports/access/evidence/AC-02.png` |
| AC-03 | employee | POST /api/leave-requests/57/review {approve} on own request | 403, request stays pending | 403 "Admin access is required.", request still pending | pass | `tests/team/e2e/reports/access/evidence/AC-03.json` |
| AC-04 | admin | approve a pending request of another employee in the Approvals screen | allowed, status becomes approved | status is approved | pass | `tests/team/e2e/reports/access/evidence/AC-04.png` |
| AC-05 | admin | POST /api/leave-requests/59/review {approve} on the admin's own request | 403, request stays pending | 403 "You cannot review your own leave request.", request still pending | pass | `tests/team/e2e/reports/access/evidence/AC-05.json` |
| AC-06 | employee | GET /api/leave-requests/60 (belongs to another employee) | 404 and no data from the request | 404 "Leave request not found." | pass | `tests/team/e2e/reports/access/evidence/AC-06.json` |
| AC-07 | employee | POST /api/leave-requests/61/cancel on own pending request | 200, status cancelled | 200, status cancelled | pass | `tests/team/e2e/reports/access/evidence/AC-07.json` |
| AC-08 | employee | POST /api/leave-requests/62/cancel on another employee's request | 403, request stays pending | 403 "Only the employee who applied can cancel this request.", request still pending | pass | `tests/team/e2e/reports/access/evidence/AC-08.json` |
| AC-09 | employee | GET /api/leave-balances?user_id=3 (another employee) | 403 | 403 "You can only view your own leave balances." | pass | `tests/team/e2e/reports/access/evidence/AC-09.json` |
| AC-10 | employee | GET /api/team (admin directory) | 403 | 403 "Admin access is required." | pass | `tests/team/e2e/reports/access/evidence/AC-10.json` |
| AC-11 | anonymous | open /leave without signing in | denied (redirect to /login) | URL is /login | pass | `tests/team/e2e/reports/access/evidence/AC-11.png` |
| AC-12 | anonymous | GET /api/leave-requests without a token | 401 | 401 "Authentication required." | pass | `tests/team/e2e/reports/access/evidence/AC-12.json` |
| AC-13 | admin | open /approvals in the browser | allowed | URL is /approvals, heading "Leave approvals" shown | pass | `tests/team/e2e/reports/access/evidence/AC-13.png` |


# Performance and recovery

*Source: `docs/team/performance.md`*

## Performance and recovery (Area 3)

### 1. Operation and limits (set before any load run)

These limits were written on 24 Nov 2026, before the first k6 run, from the
way the operation is used and not from measurements.

**Operation under test:** `POST /api/leave-requests` (an employee sends a leave
request, workflow W1). It is the state-changing step of W1: it validates the
body, checks the dates and the overlap rule, reads the balance and writes one
row. Each iteration of the script creates one single-day request and then
cancels it (`POST /api/leave-requests/{id}/cancel`), so the database returns to
the same state after every iteration and every run starts from the same data.
Only the create call is judged against the limits; the cancel call is
bookkeeping and is reported separately.

| Workload | Simulated users | Response time limit (p95 of create) | Unexpected failures |
| --- | --- | --- | --- |
| W-1 | 1 | at most **500 ms** | fewer than **1 %** |
| W-5 | 5 at the same time | at most **1000 ms** | fewer than **1 %** |

**Why these limits suit the operation**

- *p95, not the average.* p95 is the time that 95 of every 100 measured
  requests finished within. A leave form that is fast on average but takes
  several seconds for one submission in twenty is felt by users; the average
  hides that, p95 does not.
- *500 ms for one user.* A person who presses "Send request" waits for the
  confirmation. Up to about one second the wait does not break the flow of
  work; half a second leaves room on a slow laptop. The request does one
  `SELECT` for overlap, one for the balance and one `INSERT`, so it should
  need far less than this when nothing else is running.
- *1000 ms for five users.* The app is a small-team tool (the seed has ten
  people) and its API runs on Flask's single-process development server with
  SQLite, which serialises writes. Five people sending at the same instant
  will wait for each other a little, so the limit is doubled, but it stays at
  the one-second mark where users still feel the system is responding.
- *Fewer than 1 % unexpected failures.* The script expects exactly one answer
  for the create call (`201`). Anything else (a `5xx`, a timeout, a `422` that
  means the data collided, or a refused connection) is an unexpected failure.
  One in a hundred is the example the brief gives and is already generous for
  a call that, with distinct dates per user, has no legitimate reason to fail.
  Rejections that are part of the business rules (422 overlap, 422 balance) are
  not produced by this script, so they cannot hide failures.

### 2. Method

- Tool: Grafana k6 OSS 2.4.0, script `tests/team/perf/leave_requests.js`, runner
  `tests/team/perf/run_perf.ps1`, summary script `summarise_perf.py`.
- One scenario per run with a fixed number of virtual users (VUs). The first 10 s are a warm-up and
  are not measured; the next **60 s are the steady phase** the numbers are taken from (requests carry
  the tags `op:create|cancel` and `phase:warmup|steady`, and thresholds look only at `phase:steady`).
- Each iteration: create a one-day Casual request, then cancel it. Every iteration uses a new weekday
  date (starting 3 March 2031) and each VU is a different seeded employee (`demo`, `rohan.iyer`,
  `kabir.shah`, `isha.verma`, `arjun.menon`, password `demo1234`), so VUs never collide and a failed
  cancel cannot block the next create.
- No pause between iterations: a VU sends its next request as soon as the previous one is answered, which
  shows how the server behaves when kept busy.
- Each setup (1 VU, 5 VUs) is run twice on the same build, machine and data. The database is reset
  (`tests/team/scripts/reset_db.py`) before every run.
- **Calibration.** Before every run, and at the start and the end of the batch, k6 sends `GET /api/health`
  from one VU (`baseline_health.js`). It needs no login and no database, so it shows how fast this machine
  can answer at that moment. The figures sit in section 3 next to the run they belong to.
- Unexpected failure = any create answered with something other than `201` (5xx, 4xx, timeout, refused
  connection). The script never produces a business-rule rejection on purpose, so every non-201 counts.

#### How the workload changed before the reported runs

The reported numbers are from the third version of the script. The two earlier versions were
discarded because the script, not the application, produced the failures:

1. **Version 1** ran a warm-up scenario and a steady scenario one after the other. The two scenarios
   overlapped for a few seconds and used the same employee and date, so the overlap rule (HTTP 422)
   rejected some creates. Fixed with one scenario for the whole run.
2. **Version 2** used one fixed date per VU. In one run a single cancel call failed during a latency spike
   (1 of 428); the request stayed pending and every later create of that VU hit the overlap rule: 123
   "unexpected" failures (22.3 %). Fixed by using a new date every iteration. The v2 files are kept in
   `tests/team/perf/results/superseded_v2/` with an explanation.

Both changes fix defects in the test. They were made after seeing earlier results, so they are
disclosed here; the limits in section 1 were not changed at any point.


### 3. Results

Raw output: `tests/team/perf/results/vus*_run*.txt` (k6 console output) and `.json` (summary export).
Numbers are for the 60 s steady phase of the create call. Requests per second counts all requests of the
steady phase (create and cancel).

| Run | Users | p95 create | Limit | Requests/s | Creates/s | Unexpected failures (create) | Unexpected failures (cancel) | Result against the limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| vus1_run1 | 1 | **994 ms** | 500 ms | 4.47 | 2.23 | 0.00 % (0 of 134) | 0.00 % | p95 **over** the limit, failures within |
| vus1_run2 | 1 | 242 ms | 500 ms | 10.87 | 5.43 | 0.00 % (0 of 326) | 0.00 % | meets both limits |
| vus5_run1 | 5 | 675 ms | 1000 ms | 16.63 | 8.32 | 0.00 % (0 of 499) | 0.00 % | meets both limits |
| vus5_run2 | 5 | 754 ms | 1000 ms | 16.73 | 8.37 | 0.00 % (0 of 502) | 0.00 % | meets both limits |

Other figures of the create call (milliseconds):

| Run | average | median | p90 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| vus1_run1 | 234 | 76 | 779 | 1487 | 3615 |
| vus1_run2 | 96 | 64 | 180 | 477 | 1613 |
| vus5_run1 | 319 | 256 | 577 | 1210 | 1459 |
| vus5_run2 | 334 | 279 | 576 | 1092 | 1357 |

**Calibration** (`GET /api/health`, 1 user, no database): how fast the machine answered the cheapest
request right before each run.

| Measured | Requests answered | Median | p95 | Max | Belongs to |
| --- | --- | --- | --- | --- | --- |
| start of batch, 30 s | 553 | 9 ms | 121 ms | 499 ms | |
| before vus1_run1, 10 s | **25** | **332 ms** | 499 ms | 2626 ms | vus1_run1 (the run over the limit) |
| before vus1_run2, 10 s | 131 | 68 ms | 130 ms | 299 ms | vus1_run2 |
| before vus5_run1, 10 s | 563 | 9 ms | 45 ms | 233 ms | vus5_run1 |
| before vus5_run2, 10 s | 51 | 126 ms | 459 ms | 783 ms | vus5_run2 |
| end of batch, 30 s | 826 | 12 ms | 145 ms | 617 ms | |

### 4. Environment

From `tests/team/perf/results/environment.txt`:

| Item | Value |
| --- | --- |
| OS | Microsoft Windows 10 Pro 10.0.19045 |
| CPU / RAM | Intel Core i5-5300U 2.30 GHz (2 cores, 4 threads), 15.8 GB |
| Python / Flask / Werkzeug / SQLAlchemy | 3.12.10 / 3.1.3 / 3.1.9 / 2.1.9 |
| Node | 22.17.1 |
| k6 | 2.4.0 (go1.26.11, windows/amd64), installed with `winget install GrafanaLabs.k6` |
| Server | `flask run` (Werkzeug development server, threaded), SQLite file `backend/leave.db`, no reverse proxy |
| Build | git commit `a706e764f9358058f9d7d6d40d211b35c468f5fb` plus the working-tree changes of this branch |
| Load generator | k6 on the same machine as the server (they share the 2 cores) |

The machine is a laptop that was also running a code editor, browsers and an unrelated background
search process during the runs. That load was not controlled and it is the main limit on how far
these numbers can be trusted (see section 5).

### 5. Interpretation against the limits

| Criterion (set before the runs) | Target | Actual | Verdict |
| --- | --- | --- | --- |
| W-1, p95 of create | at most 500 ms | 994 ms and 242 ms | met in 1 of 2 runs |
| W-1, unexpected failures | under 1 % | 0 % and 0 % | met |
| W-5, p95 of create | at most 1000 ms | 675 ms and 754 ms | met in 2 of 2 runs |
| W-5, unexpected failures | under 1 % | 0 % and 0 % | met |

- **Correctness under concurrency held.** Across the 1461 create calls of the four reported runs (and the
  same number of cancel calls) there was not one unexpected response, and the data returned to its starting
  state after every iteration. Five users writing to SQLite at the same time did not produce
  "database is locked" errors or duplicates in these runs.
- **The 500 ms limit for one user was missed once, and the evidence points at the machine, not the code.**
  In `vus1_run1` the median create took 76 ms, but a minority of requests were very slow (p90 779 ms,
  max 3.6 s). The calibration taken 10 s before that run answered 25 requests in 10 s with a 332 ms median
  for a request that normally takes 9 ms, so the machine itself was stalled at that time. In `vus1_run2`,
  with a quieter machine, the same script on the same build gave p95 242 ms. Two runs are too few to give a
  confident pass for this workload, so the honest status of W-1 is "met when the machine is quiet, not
  reproducibly met on this laptop". A repeat on an idle machine (or more runs) is the next step.
- **The 1000 ms limit for five users was met twice**, including `vus5_run2`, whose calibration shows the same
  kind of disturbance (median 126 ms) while p95 stayed at 754 ms.
- **Throughput does not scale with users.** Five users completed about 8.3 creates/s, against a best of
  5.4 creates/s for one user: 5 times the users gave about 1.5 times the throughput, and the latency per request
  rose (median 64 to 279 ms). That is the signature of a single-process server on two cores that also run the
  load generator, with SQLite serialising writes. The development server is not meant for production; a
  production WSGI server and a client/server database would be the first change to try.
- **Why the limits suited the operation.** The problem showed in the slow tail (p90 to max) and not in the
  average: the average of `vus1_run1` (234 ms) was well inside 500 ms, only p95 exposed the problem.

Finding PERF-01 in [defects_area3.md](defects_area3.md): the latency tail of `POST /api/leave-requests` is
sensitive to host load, and throughput is capped at about 8 creates/s on this machine.

### 6. Failure and recovery test

`tests/team/recovery/` (pytest, 4 tests, all passing). A test double replaces `db.session.commit` for the
first call so it raises `sqlalchemy.exc.OperationalError("database is locked")`, which is what SQLite reports
when the database is unavailable at the moment a write completes. The real application code runs.

| Step | Approval (`POST .../review`) | Create (`POST /api/leave-requests`) |
| --- | --- | --- |
| Before | request pending, `used_days` 0, one request | no requests |
| Fault | commit fails once; the error reaches the caller (HTTP 500 when exception propagation is off) | commit fails once |
| State after the failure | request still `pending`, no reviewer, no note, `used_days` 0, still one request | still no request |
| Retry with the fault removed | `200`, status `approved`, note kept | `201`, one request stored |
| Final state | `used_days` grew by the request's 3 days **once**, one request (no duplicate) | exactly one request; sending the same body again is refused with `422` (overlap), so still one |
| Extra | a second approval after the success gets `409`, so the balance cannot be charged twice | |

Why it is safe: the code changes the request and the balance inside one session and commits once at the end,
so a failed commit rolls back both. The recovery relies on Flask discarding the session at the end of the
request, which the dedicated `app` fixture in `tests/team/recovery/conftest.py` reproduces (see the README
there for why the shared Area 2 fixture could not be used).

Known gap, from the Area 2 weaknesses (WK-10): the overlap rule is checked in Python only, so two identical
create requests sent at exactly the same moment could still both pass. The recovery test covers sequential
retries; the concurrent case was not reproduced by the k6 runs because every virtual user has its own dates.

*Source: `tests/team/recovery/README.md`*

## Recovery tests (pytest)

Controlled failure and recovery of the two state-changing operations of the workflows:
approving a request (`POST /api/leave-requests/{id}/review`) and creating one
(`POST /api/leave-requests`).

The test double replaces `db.session.commit` for the first call so it raises the error
SQLite reports when the database is locked or unavailable. Each test:

1. records the state before (request status, `used_days`, number of requests),
2. makes the write fail once and checks what was persisted (nothing),
3. removes the fault, retries, and checks the final state (one approval, `used_days` grew
   once, no duplicate request).

```powershell
backend\.venv\Scripts\python -m pytest tests/team/recovery -v
```

| Test | What it shows |
| --- | --- |
| `test_approval_survives_a_failed_commit` | failed approval leaves the request pending and `used_days` unchanged; the retry approves once |
| `test_failed_commit_is_reported_as_http_500` | with exception propagation off (as in production) the client gets HTTP 500 and nothing changes |
| `test_a_second_retry_cannot_double_count` | retrying after a success is refused with 409, so the balance cannot be charged twice |
| `test_create_survives_a_failed_commit_without_duplicates` | failed create stores no row; the retry stores exactly one; a repeat of the same body is refused |

`conftest.py` reuses the API client, sign-in and leave-type fixtures of `tests/team/api`, but defines
its own `app` fixture. The Area 2 fixture keeps one application context open for the whole test, so
every request shares one database session and a failed commit leaves pending changes in that session.
In production each request gets its own session, which Flask discards when the request ends; the
fixture here does the same.

With `TESTING = True` Flask re-raises unhandled exceptions into the test instead of answering 500,
which is why the first test catches `OperationalError` and the second turns propagation off.


# Defect management and root cause analysis

*Source: `docs/team/defects.md`*

## Defect log, triage, root cause analysis and Pareto

All findings of the three areas in one list. Area detail stays in
`tests/team/api/reports/endpoint_weaknesses.md` (WK-01..WK-12),
`docs/team/defects_area3.md` (DEF-A3, A11Y, SEC, PERF) and `docs/static_analysis.md` (S-01).
Each row is logged as a GitHub Issue with labels `severity:*`, `priority:*`,
`category:*` and a triage comment; issue text for WK-01..WK-12 is in
`tests/team/api/reports/github_issues.md`.

Scales. Severity: Critical (data loss or security breach), Major (a rule or a main flow
is broken), Minor (wrong but with a workaround), Trivial (cosmetic or contract
inconsistency); axe "Serious" is treated as Major for counting. Priority: High (fix
before release), Medium (fix in the next change), Low (backlog).

Triage decisions: **Fix now** (blocks release or is a one-line fix), **Defer** (next
change, risk accepted for this release), **Won't fix** (documented behaviour or outside
our control).

### 1. Log

| Id | Category | Summary | Severity | Priority | Status | Triage decision and reason | Risk |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WK-01 | Data integrity | `year` not range-checked; a GET creates balance rows | Minor | Low | Open | Defer: no wrong figures shown, rows are harmless | R-11 |
| WK-02 | Input validation | Fractional / string `leave_type_id` truncated by `int()` | Minor | Low | Open | Defer: the UI sends integers only | R-11 |
| WK-03 | Input validation | `%` and `_` in search act as wildcards | Minor | Low | Open | Defer: read-only, own data only | R-05 |
| WK-04 | Business rule | Pending request starting today can be created but not cancelled | Major | Medium | Open | **Fix now**: breaks FR-11 / BR3, one-line change (RCA below) | R-02 |
| WK-05 | Reliability | Admin list with `department` + `q` answers 500 | Major | Medium | Open | **Fix now**: admin queue unusable with both filters (RCA below) | R-05 |
| WK-06 | Business rule | Stale pending request can still be approved | Minor | Low | Open | Defer: depends on assumption AS-1; confirm with the product owner | R-07 |
| WK-07 | Input validation | Non-string password answered 401 or 422 inconsistently | Trivial | Low | Open | Won't fix: no user impact | R-11 |
| WK-08 / SEC-03 | Security | Deactivated user's token still works on `/api/leave-types` | Minor | Medium | Open | Defer: endpoint returns public reference data only | R-06 |
| WK-09 | Input validation | Unknown id with a bad body answers 422 before 404 | Trivial | Low | Open | Won't fix: order of checks is a contract choice | R-11 |
| WK-10 | Data integrity | No database constraint against concurrent duplicate requests | Major | Medium | Open | Defer: not reproduced under k6 (0 duplicates); needs a schema change | R-04 |
| WK-11 | Business rule | Pending requests do not reserve days; the second approval fails | Minor | Low | Open | Won't fix: documented in the README; server re-checks (FR-09) | R-01 |
| WK-12 | Input validation | `page` / `per_page` clamped silently | Trivial | Low | Open | Won't fix: documented behaviour | R-11 |
| WK-13 | Usability | "Unassigned" department tab in the team directory shows nobody | Minor | Low | Open | Defer: affects only self-registered users without a department | R-12 |
| DEF-A3-01 | Business rule | Apply / Review dialogs show the current year's balance, not the request's year | Major | Medium | Open | **Fix now**: misleads on BR1; server still refuses, so no wrong data | R-01, R-12 |
| A11Y-01 | Accessibility | Muted text contrast below 4.5:1 | Major (axe Serious) | Medium | Partly fixed | Fixed on My leave; avatars and login text deferred | R-10 |
| A11Y-02 | Accessibility | Dialog does not take focus | Major | High | **Fixed** | Fixed in `Modal.jsx`, verified by U-04 | R-10 |
| A11Y-03 | Accessibility | Dialog does not trap or return focus | Major | High | **Fixed** | Fixed in `Modal.jsx`, verified by U-05 | R-10 |
| A11Y-04 | Accessibility | Empty table header cell | Minor | Low | Partly fixed | Fixed on My leave; Approvals deferred | R-10 |
| A11Y-05 | Accessibility / SEO | `robots.txt` serves HTML | Trivial | Low | **Fixed** | `frontend/public/robots.txt` | - |
| A11Y-06 | Accessibility | Errors not announced assertively, not tied to inputs | Minor | Medium | Open | Defer: next UI change | R-10 |
| SEC-01 | Security | Access token in `localStorage` | Minor | Medium | Open | Defer: no XSS sink found | R-08 |
| SEC-02 | Security | No security headers (CSP, frame, nosniff, HSTS) | Major | Medium | Open | Defer to deployment config (reverse proxy); risk accepted for local release | R-08 |
| SEC-04 | Security | No login rate limit or lockout | Major | Medium | Open | Defer: needs a limiter dependency | R-08 |
| SEC-05 | Security | `JWT_SECRET_KEY` falls back to a fixed string | Major | Medium | Open | **Fix now**: refuse to start without the variable outside development | R-08 |
| SEC-06 | Security | react-router 6.30.6 moderate advisories | Minor | Low | Open | Defer: not exploitable here; fix is a major upgrade | R-08 |
| SEC-07 | Security | Google Fonts without SRI | Minor | Low | Open | Defer: self-host fonts later | R-08 |
| SEC-08 | Security | `Server` header discloses versions | Trivial | Low | Open | Defer to deployment config | R-08 |
| S-01 | Security | SonarQube vulnerability: CSRF protection disabled | Minor | Low | Open | Won't fix for now: the API uses bearer tokens, not cookies, so CSRF does not apply; mark as reviewed in SonarQube | R-08 |
| PERF-01 | Performance | p95 of create depends on host load (994 ms once) | Minor | Medium | Open | Defer: rerun on an idle machine; production server next | R-09 |

Totals: 29 unique findings (SEC-03 is the same defect as WK-08 and counted once);
3 fixed, 2 partly fixed, 24 open. Severity: 0 Critical, 10 Major, 14 Minor, 5 Trivial.

### 2. Root cause analysis

#### WK-04: a pending request that starts today cannot be cancelled

Observed: `POST /api/leave-requests` accepts a request with `start_date = today`; the same
employee then calls cancel and gets 409 "Leave that has already started cannot be
cancelled." The request is still pending. Test: `test_wk04_pending_request_starting_today_can_be_cancelled` (xfail).

5 Whys

1. Why is the cancel refused? `cancel_leave_request` refuses every request with `start_date <= date.today()` (`backend/app/api/leaves.py`).
2. Why does that include pending requests? The date check applies to both statuses, although it was meant to protect approved leave that is already being taken.
3. Why can such a request exist at all? `validate_leave_window` only rejects `start < today`, so today is a valid start date.
4. Why do the two rules disagree? They were written in different places (service and route) with no shared definition of "already started"; the README rule ("cancel pending or upcoming approved leave") was not turned into a test.
5. Why was this not caught upstream? The upstream tests check cancel with future dates only; no boundary test at `start = today`.

Fishbone (causes by category)

![Fishbone for WK-04](../report/fishbone-wk04.png)

- Corrective action: apply the date check to approved requests only
  (`if leave_request.status == "approved" and leave_request.start_date <= date.today()`),
  then remove the `xfail` mark from `test_wk04_...` so it guards the fix.
- Preventive action: keep 3-point BVA on every date rule (`today-1`, `today`, `today+1`) in
  the generator (`x-min-relative: today`), and define "started" once in `services.py`
  for both create and cancel.

#### WK-05: the admin list answers 500 when department and search are combined

Observed: `GET /api/leave-requests?department=Design&q=a` as admin gives HTTP 500; the
server log shows `sqlite3.OperationalError: ambiguous column name: users.department`.
Test: `test_wk05_admin_can_combine_department_and_search` (xfail).

5 Whys

1. Why the 500? SQLite cannot resolve `users.department` because the `users` table appears twice in the query.
2. Why twice? The `department` filter and the `q` search each call `query.join(User, ...)` independently.
3. Why independently? Each filter was added as a self-contained block; neither checks whether the join is already there.
4. Why did no test combine them? Upstream tests and the UI exercise one filter at a time; combinations were never listed as a test condition.
5. Why are combinations not listed? There was no specification of the query parameters; our OpenAPI spec is the first place they are written down together.

Fishbone

![Fishbone for WK-05](../report/fishbone-wk05.png)

- Corrective action: join `User` once when either `department` or `q` needs it (a flag
  set before the two filters), then remove the `xfail` mark from `test_wk05_...`.
- Preventive action: the generator produces pairwise combinations of optional query
  parameters for list endpoints; any 5xx in a generated case fails the suite.

The two Area 3 major findings (DEF-A3-01 and A11Y-02/03) have their own 5 Whys,
corrective and preventive actions in `docs/team/defects_area3.md`.

### 3. Pareto by category

| Category | Findings | % | Cumulative % |
| --- | --- | --- | --- |
| Security | 9 | 31 | 31 |
| Accessibility / usability | 7 | 24 | 55 |
| Input validation | 5 | 17 | 72 |
| Business rule | 4 | 14 | 86 |
| Data integrity | 2 | 7 | 93 |
| Reliability | 1 | 3 | 97 |
| Performance | 1 | 3 | 100 |

Counting: Security = WK-08, SEC-01, SEC-02, SEC-04..SEC-08, S-01; Accessibility /
usability = A11Y-01..A11Y-06, WK-13; Input validation = WK-02, WK-03, WK-07, WK-09,
WK-12; Business rule = WK-04, WK-06, WK-11, DEF-A3-01; Data integrity = WK-01, WK-10;
Reliability = WK-05; Performance = PERF-01.

![Pareto of findings by category](../report/pareto.png)

The chart is drawn by `tests/team/scripts/make_report_figures.py` from the table above.

Reading: three categories (security, accessibility/usability, input validation) hold 72 %
of the findings. Most security findings are configuration (headers, secret, rate limit)
rather than code paths, so one deployment-hardening change would close five of the nine.
The business-rule category is smaller but holds three of the four "Fix now" items, which is
why the release decision rests on it (completion report, EC-2).

*Source: `docs/team/defects_area3.md`*

## Area 3 findings (usability, accessibility, security, performance)

Severity and priority use the scale of the shared test plan (Critical / Major / Minor /
Trivial; High / Medium / Low). Risk ids refer to `docs/team/risk_register.md`. Each row should become a GitHub Issue; the
`Status` column says what has been done in this branch.

| Id | Area | Finding | Evidence | Severity | Priority | Risk | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEF-A3-01 | Usability / BR1 | The Apply and Review dialogs show the balance of the **current year** (`GET /api/leave-balances` without `year`), not the year of the requested dates. For a request in another year the "needs N days, but only M remain" warning shows the wrong M and the Approve button is not disabled. The server still refuses the request, so no wrong data is stored, but the user only learns it after sending. | `UC-01-D1`, `UC-02-D1` (expected failures), `UC-02-E2` | Major | Medium | R-01, R-12 | Open |
| A11Y-01 | Accessibility | Text colour `#6f7484` on `#ece4d4` (filter tabs) has contrast 3.68:1 (needs 4.5:1). Same token on the avatar initials (3.62:1, 1.4:1 on login) and on the demo box text (4.09:1). | axe `color-contrast`, Lighthouse `color-contrast` | Serious | Medium | R-10 | Filter tabs fixed (My leave); avatars and login text open |
| A11Y-02 | Accessibility | Opening a dialog does not move focus into it. Focus stays on the button behind it, so a keyboard user must Tab through the whole page to reach the form. | `U-04`, manual Tab order in `U-03` | Major | High | R-10 | Fixed in `Modal.jsx` |
| A11Y-03 | Accessibility | The dialog does not trap focus; Tab leaves it and moves through the page behind (which `aria-modal="true"` says is inert). Closing does not return focus to the opener. | `U-05` | Major | High | R-10 | Fixed in `Modal.jsx` |
| A11Y-04 | Accessibility | Table header cell with no text (`<th aria-label="Actions" />`); screen readers announce an empty header. | axe `empty-table-header` | Minor | Low | R-10 | Fixed on My leave; same pattern left on Approvals |
| A11Y-05 | SEO | `/robots.txt` returns the app shell (HTML), so Lighthouse reports "robots.txt is not valid". | Lighthouse `robots-txt` | Trivial | Low | - | Fixed (`frontend/public/robots.txt`) |
| A11Y-06 | Accessibility | Errors and success messages are all `role="status"`. An error that appears after submit is announced politely, and the field errors are not tied to their inputs with `aria-describedby` or `aria-invalid`. | source review of `InlineAlert.jsx`, `ApplyLeaveModal.jsx` | Minor | Medium | R-10 | Open (not detected by either tool) |
| SEC-01 | Security | The access token is stored in `localStorage` (`leavedesk.token`); any script on the page can read it. No XSS sink was found in `frontend/src` (no `dangerouslySetInnerHTML`, `innerHTML` or `eval`), so the practical risk today is low, but one future XSS would expose every session. | source review, Playwright reads the key | Minor | Medium | R-08 | Open |
| SEC-02 | Security | No security headers on API or UI responses: no CSP (ZAP Medium), no anti-clickjacking header (ZAP Medium), no `X-Content-Type-Options` (ZAP Low, 34 instances), no `Referrer-Policy`, no HSTS. | ZAP passive scan, Playwright `PC-01`, `docs/team/security.md` section 4 | Major | Medium | R-08 | Open |
| SEC-03 | Security | WK-08: a token of a deactivated user still works on endpoints that do not call `current_user()` (`GET /api/leave-types`). | `tests/team/security/test_token_of_deactivated_user.py` | Minor | Medium | R-06 | Open |
| SEC-04 | Security | No rate limit or lockout on `POST /api/auth/login`; unlimited password guesses. | source review (`auth.py`, no limiter anywhere in `backend/app`) | Major | Medium | R-08 | Open |
| SEC-05 | Security | `JWT_SECRET_KEY` falls back to a fixed development string when the environment variable is missing (`config.py`). A deployment that forgets `.env` would accept forged tokens. | source review | Major | Medium | R-08 | Open |
| SEC-06 | Security | `npm audit`: `react-router` / `react-router-dom` 6.30.6 has two moderate advisories (GHSA-wrjc-x8rr-h8h6 open redirect via backslash in `<Link>`/`useNavigate`; GHSA-337j-9hxr-rhxg `deserializeErrors` in SSR hydration). The app does not navigate to user-supplied URLs and does not use SSR hydration, so exposure is low. | `tests/team/security/reports/npm_audit.json` | Minor | Low | R-08 | Open (fix is a major upgrade to 7.18+) |
| SEC-07 | Security | The Google Fonts stylesheet is loaded from a third party without a Subresource Integrity attribute (ZAP Medium, `frontend/index.html`). SRI cannot be added because Google serves different CSS per browser; every page load also contacts Google. | ZAP passive scan | Minor | Low | R-08 | Open (self-host the fonts) |
| SEC-08 | Security | Every API response carries `Server: Werkzeug/3.1.9 Python/3.12.10` (ZAP Low, 29 instances). | ZAP passive scan | Trivial | Low | R-08 | Open |
| PERF-01 | Performance | The tail latency of `POST /api/leave-requests` (p90 to max) depends strongly on how busy the host is: the same 1-user workload gave p95 994 ms (busy machine, limit 500 ms) and 242 ms (quieter machine). Five users reach about 8.3 creates/s against 5.4 for one user, so throughput is capped by the single-process dev server, SQLite and the 2-core host. Correctness held: 0 unexpected failures in 1461 creates. | `tests/team/perf/results/`, `docs/team/performance.md` | Minor | Medium | R-09 | Open (repeat on an idle machine; a production WSGI server and database are the next change to try) |

### Root cause and fix for the two major findings

**DEF-A3-01 (balance year)**

- Why 1: the dialog shows "only 10 days remain" for a request in 2027 where 12 remain.
- Why 2: it reads the balance list it already holds (`balances` in `MyLeavePage`, loaded once).
- Why 3: that list comes from `GET /api/leave-balances` without a `year`, so the server answers for the current year.
- Why 4: the dialog's price check was written against "the balance" as if there were only one per leave type, while balances are per year.
- Why 5: no test covered a request in a different year than today, and the API tests (Area 2) correctly check the server, which already uses the request's year.
- Corrective action: load the balance for `start_date`'s year when the dates change (Apply dialog) and for `request.start_date`'s year (Review dialog), as the server does (`validate_leave_window(..., start.year)`).
- Preventive action: keep `UC-01-D1` and `UC-02-D1` in the suite. They are expected failures today and become failures-to-remove the day the defect is fixed, because Playwright reports an unexpected pass.

**A11Y-02/03 (dialog focus)**

- Why 1: keyboard users cannot reach the form without tabbing through the page.
- Why 2: focus is never moved when the dialog opens.
- Why 3: `Modal.jsx` renders the markup and handles Escape only.
- Why 4: the component was built and checked with a mouse; no automated tool checks focus order, so neither axe nor Lighthouse flagged it.
- Why 5: no keyboard test existed before this area.
- Corrective action: `Modal.jsx` moves focus into the dialog, keeps Tab inside, and returns focus to the opener.
- Preventive action: `U-03`, `U-04`, `U-05` run on every UI change.


# Monitoring: weekly progress and GQM

*Source: `docs/team/progress/gqm.md`*

## GQM: goal, questions, metrics

**Goal**: assess whether the leave-request module of LeaveDesk is ready to release, from
the point of view of the test team, in the local test environment.

| Question | Metric | Definition | Source |
| --- | --- | --- | --- |
| Q1 How many defects does the tested code hold? | Defect density | unique findings ÷ KLOC of the code they are in | `docs/team/defects.md`; backend size 0.955 KLOC (SonarQube ncloc), frontend 3.32 KLOC (non-blank lines of `frontend/src`, no SonarQube run on it) |
| Q2 Are all requirements tested? | Requirements coverage | requirement ids with at least one test ÷ 16 ids (FR-01..FR-12, BR1..BR4) | `docs/team/traceability.md` |
| Q3 Do fixes hold? | Reopen rate | defects reopened after being marked fixed ÷ defects marked fixed | `docs/team/defects.md`, GitHub Issues |

*Source: `docs/team/progress/week-1.md`*

## Progress report, week 1 (16–22 Nov 2026)

### Planned vs done

| Planned (test plan §6) | Status | Evidence |
| --- | --- | --- |
| Repository, baseline tag, workflows, requirement ids | Done 19 Nov (tag only on 29 Nov) | `tests/team/api/README.md`, commit `4e081a2` |
| Area 2: OpenAPI spec, generator, API suite | Done 19 Nov | `tests/team/api/` |
| Area 1: SonarQube, unit tests, mutation, CI | Done 21 Nov | `docs/static_analysis.md`, `docs/whitebox_unit_testing.md`, `docs/mutation_analysis.md`, `docs/ci_pipeline.md` |
| Area 1: blocked PR and fix PR | Branches pushed 21 Nov | `area1/weaken-balance-check`, `area1/all-gates-pass` |
| Area 3 started | Not started (planned from 22 Nov) | - |
| Shared documents | Not started | - |

### Deviations

- The CI pipeline took far longer than planned: pytest-cov crashed with SQLAlchemy's
  C extensions on the Linux runner (series of fix commits on 21 Nov). Risk R-14 occurred.
- The `baseline` tag was not created in week 1; it was added on 29 Nov (points at
  `b002faa`, the upstream commit the group forked from).

### Control actions

- Coverage moved from pytest-cov to `coverage run` so the gate could stay; CI pinned to
  Python 3.11 (Area 1).
- Area 3 kept its start date; the handoff files were written so it could start without
  waiting for the Area 1 merge.

### GQM metrics (definitions in `gqm.md`)

| Metric | Value | Reading in context |
| --- | --- | --- |
| Defect density | 12 findings (WK-01..WK-12) ÷ 0.955 KLOC = **12.6 per KLOC** (backend) | High for a small codebase, but 5 of the 12 are Trivial/Minor input-validation contract issues found by the generator; only WK-04 and WK-05 are Major. |
| Requirements coverage | **16 of 16 (100 %)** at API level | All ids have API tests; browser coverage still 0 because Area 3 had not started. |
| Reopen rate | **0 %** (0 fixed, 0 reopened) | Nothing fixed yet, so the metric carries no information this week. |

*Source: `docs/team/progress/week-2.md`*

## Progress report, week 2 (23–29 Nov 2026)

### Planned vs done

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

### Deviations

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

### Control actions

- Revert of the PR #1 merge; branch protection with required checks to be turned on so a
  red PR cannot be merged again (Shahzad).
- Every browser test result in the traceability matrix now comes from a recorded run only;
  hand-written "pass" rows were removed.
- Every recorded run is kept in `tests/team/e2e/reports/logs/` (runs 6, 7 and 8 on 29 Nov),
  so the corrections to UC-01-E5 and U-03 can be traced.

### GQM metrics (definitions in `gqm.md`)

| Metric | Value | Reading in context |
| --- | --- | --- |
| Defect density | Backend 17 ÷ 0.955 KLOC = **17.8 per KLOC**; frontend 12 ÷ 3.32 KLOC = **3.6 per KLOC**; overall 29 ÷ 4.27 KLOC = **6.8 per KLOC** | The backend figure rose because security review added configuration findings (SEC-04, SEC-05, SEC-08, S-01) that are not code paths. The frontend is three times larger but much less dense: its findings are mostly accessibility, found by tools in a single pass. |
| Requirements coverage | **16 of 16 (100 %)** with at least one test; 16 of 16 at API level; 16 of 16 in the browser once FR-06 is counted through UC-04/UC-05 | Coverage is complete by id; depth differs (FR-08, FR-10, FR-11, FR-12 and BR3 have no unit test because their logic sits in the routes, which the API tests cover). |
| Reopen rate | **0 %** (3 fixed: A11Y-02, A11Y-03, A11Y-05; 0 reopened) | The fixes are guarded by U-04, U-05 and the Lighthouse rerun, so a reopen would show as a failing test. The sample is small, so the number says little yet. |


# Test completion report and release decision

*Source: `docs/team/completion_report.md`*

## Test completion report

| | |
| --- | --- |
| System | LeaveDesk, baseline `b002faa`, tested build: `main` on 29 Nov 2026 |
| Period | 16–29 Nov 2026 |
| Plan | `docs/team/test_plan.md` v1.1 |

### 1. What was tested

| Level | Suite | Size | Latest result | Run |
| --- | --- | --- | --- | --- |
| Unit (white box) | `tests/team/area1/test_services.py` | 43 tests | 43 passed; `services.py` 100 % statement (65/65) and branch (30/30); mutation 81/81 killed | 29 Nov, after reverting the PR #1 merge |
| API and integration | `tests/team/api/` | 251 tests, 1427 API calls | 245 passed, 6 xfailed (WK-01..WK-06, all as expected); API coverage 100 % on all 8 criteria | 29 Nov |
| Recovery | `tests/team/recovery/` | 4 tests | 4 passed | 29 Nov |
| Security (pytest) | `tests/team/security/` | 4 tests | 3 passed, 1 xfailed (WK-08) | 29 Nov |
| Browser: use cases UC-01..UC-07, usability, security | `tests/team/e2e/` (projects use-cases, usability, security) | 71 tests | 71 passed (UC-01-D1, UC-02-D1 and UC-05-E3 are expected failures that document DEF-A3-01 and WK-13) | 29 Nov, run 8, `reports/logs/run8_final.txt` |
| Browser: accessibility scans | `tests/team/e2e/specs/accessibility/` | 6 scans | all ran; findings in chapter on accessibility | 27 Nov, `reports/logs/axe_before.txt`, `axe_after.txt` |
| Accessibility scans | axe-core, Lighthouse | 6 screens before / after | My leave: axe 6 → 0 elements; Lighthouse accessibility 96 → 100 on three screens | 27 Nov |
| Security scans | ZAP passive, pip-audit, npm audit | 37 URLs; 57 Python packages; npm tree | 0 High / 9 Medium / 63 Low ZAP alerts; 0 Python vulnerabilities; 2 moderate npm advisories | 27 Nov |
| Performance | k6, 1 and 5 users, 2 runs each | 4 runs ≥ 60 s steady | see EC-3 | 27 Nov |

### 2. What was not tested

- MySQL 8 (all runs use SQLite); behaviour of WK-05 and WK-10 may differ there.
- Browsers other than Chromium; mobile layouts.
- Load beyond five users, and soak or spike tests.
- Concurrent duplicate submission (WK-10) at the exact same instant; only sequential
  repeats and a failed-commit retry were tested.
- Frontend code was not analysed by SonarQube (backend only).

### 3. Deviations from the plan

| Deviation | Effect | Handling |
| --- | --- | --- |
| PR #1 (meant to stay blocked) was merged into `main` on 29 Nov | `main` red, boundary tests missing | Reverted the same day; suites rerun; branch protection to be enabled |
| UC-04..UC-07 written on the last day, run on 29 Nov | Runs 6 and 7 failed two older tests (UC-01-E5 on a Sunday, U-03 with this machine's date format) | Both tests corrected (commits `2ebccd0`, `186b4b3`); run 8: 71 of 71 passed; runs 6 and 7 logs kept |
| SonarCloud step added to CI without the organisation key and token | CI quality gate cannot complete until configured | Open action for Area 1 |
| Performance run vus1_run1 on a busy host | p95 994 ms against 500 ms | Disclosed in `performance.md`; second run 242 ms |

### 4. Exit criteria: actual vs target

| Id | Criterion | Target | Actual | Met? |
| --- | --- | --- | --- | --- |
| EC-1 | API coverage, all criteria incl. status codes | 100 % (37 / 37 status codes) | 100 % on all 8 criteria, 37 / 37 status codes | **Met** |
| EC-2 | Open defects of severity Major or above on BR1 or BR3 | 0 | 2 open: WK-04 (BR3, Major), DEF-A3-01 (BR1, Major) | **Not met** |
| EC-3 | p95 of create ≤ 500 ms (1 user) and ≤ 1000 ms (5 users), < 1 % unexpected failures, every run | 4 of 4 runs within both limits | 3 of 4 runs within both limits (vus1_run1: p95 994 ms); 0 % unexpected failures in all runs | **Not met** (1 run over) |
| - | Supporting: statement and branch coverage of `services.py` | 100 % | 100 % | Met |
| - | Supporting: mutation score | 100 % | 100 % (81 / 81, plus 4 / 4 custom) | Met |
| - | Supporting: requirements coverage | 100 % | 16 / 16 | Met |
| - | Supporting: every browser flow passing in the last recorded run | all | 71 of 71 in run 8, plus the 6 accessibility scans | Met |

### 5. Open defects

24 open of 29 (full list and triage in `docs/team/defects.md`). Open Major: WK-04, WK-05,
WK-10, DEF-A3-01, SEC-02, SEC-04, SEC-05, A11Y-01 (partly fixed). None Critical.

### 6. Residual risk per risk

| Risk | Level | Residual after testing | Why |
| --- | --- | --- | --- |
| R-01 Balance exceeded (BR1) | High | **Medium** | Server checks hold at all boundaries and at approval (unit, API, mutation); the UI hint for another year is wrong (DEF-A3-01), so users can be misled but no wrong data is stored. |
| R-02 Double or forbidden state change (BR3) | High | **Medium** | All transitions tested, retries do not double count; WK-04 blocks a valid cancel. |
| R-03 Wrong days returned on cancel | Medium | Low | Read-back after cancel at API and browser level. |
| R-04 Concurrent duplicates | High | **Medium** | Sequential and retry cases safe; no database constraint (WK-10). |
| R-05 Admin list fails with combined filters | High | **High** | WK-05 confirmed (500); not fixed. |
| R-06 Access to others' data | High | Low | 13 browser access checks, 401/403 on every endpoint; WK-08 limited to public reference data. |
| R-07 Stale request approved | Medium | Medium | WK-06 confirmed; depends on assumption AS-1. |
| R-08 Session / token exposure | High | **Medium** | No exploitable path found, but missing headers, no rate limit and a default secret remain. |
| R-09 Slow create | Medium | Medium | One run over the limit; cause points to host load, not proven. |
| R-10 Inaccessible dialogs | High | Low | Focus management fixed and guarded by tests; remaining contrast and announcement issues Minor. |
| R-11 Invalid input accepted | Medium | Low | Every field partitioned and bounded; remaining findings are Minor/Trivial. |
| R-12 Screen differs from records | Medium | Medium | DEF-A3-01 and WK-13 open (both confirmed by expected-failure tests in run 8); every other screen figure matched the API read-back in UC-04..UC-07. |

### 7. Recommendation: **HOLD**

The release criteria are not all met. EC-1 is met, but EC-2 fails on two Major defects in
the two highest-risk rules (WK-04 on BR3, DEF-A3-01 on BR1), and EC-3 fails in one of four
runs. R-05 also stays High because WK-05 makes the admin queue fail with two filters.

Conditions to change the decision to **release**:

1. Fix WK-04 and DEF-A3-01 (both are small changes, see `docs/team/defects.md`), remove
   the expected-failure marks from their tests and see them pass in CI.
2. Fix WK-05 (one join), so R-05 drops to Low.
3. Rerun the 1-user k6 workload twice on an idle machine; both runs within 500 ms.
4. Keep the full Playwright suite passing after the fixes (it passed in run 8, 71 of 71).


# AI-use record

*Source: `docs/team/ai_use_record.md`*

## AI-use record

Every use of an AI tool in this project is listed here: tool, purpose, output, and what
was checked or changed. Prompts are kept. Each member adds rows for their own area.

The "Checked by member" column is for the member to fill in after reading the output
until they can explain it. A row without that is not finished.

### Area 1 (static analysis, unit testing, mutation testing, CI pipeline)

Member: Shahzad. Tool for all rows: Claude Code (Claude Sonnet 4.6) running in VS Code
against a local clone of the repository.

Prompt that started the work (kept verbatim): "there is an md file of name shahzad-remaining, read
that and complete whatever is required in it end to end". A prior session had already produced the
test file, CI workflow and evidence; this session completed the remaining gaps listed in
`shahzad-remaining.md`.

| # | Purpose | Output | What was verified by running it | Checked by member |
| --- | --- | --- | --- | --- |
| 1 | Static analysis | SonarCloud scan via GitHub App on PR #1 and PR #2 (12 screenshots in `evidence/area1/01-static-analysis/`) | Opened each screenshot; confirmed the project-level dashboard and issue-list pages show real issue counts, not empty states. Verified the two PRs (the failing one and the fix) both appear in the SonarCloud history. | Read the screenshots and confirmed they match the PR numbers in the GitHub Actions tab. |
| 2 | Unit test file | `tests/team/area1/test_services.py` (43 tests), `tests/team/area1/conftest.py` | Ran `python -m pytest tests/team/area1/test_services.py -v` locally; all 43 passed. Reviewed each test to confirm the assertion matches the described behaviour. | Can explain every assertion: `test_end_before_start` uses a deliberately wrong assertion to produce a red CI gate for the weaken-balance-check PR; the main branch has no broken assertions. Correction (29 Nov): PR #1 was merged into `main` by mistake on 29 Nov, so the deliberately wrong assertion was on `main` until the merge was undone in `1e5bd76`; `main` now has 43 passing tests. Checked by Shahzad. |
| 3 | Mutation testing | 81 mutants, 100% killed; `evidence/area1/03-mutation-testing/mutation_evidence.png` | Ran `python -m mutmut run` and `python -m mutmut results` in `backend/`; all 81 mutants reported as killed. Screenshot captured and pushed. | Can name the two custom operators (boundary shift and conditional inversion) and explain why each of the 81 mutants is killed by which tests. |
| 4 | CI pipeline | `.github/workflows/ci.yml` (quality-gate + frontend-build jobs); `evidence/area1/04-ci-pipeline/` with passing and failing PR screenshots | Checked Actions tab on GitHub; PR area1/all-gates-pass shows green, PR area1/weaken-balance-check shows red. Verified the mutmut enforce step exits non-zero when a surviving mutant is detected. | Understand the SQLAlchemy InternalTraversal TypeError that blocked pytest-cov on Linux, and why `--cov` was removed from CI entirely. Can explain the mutation-score parsing logic. |
| 5 | Use case documents | `docs/team/use_cases/UC-04.md` (view balances) and `UC-05.md` (team directory) | Read both documents; confirmed they follow UC-01..03 layout: actor, preconditions, main flow, 2+ alternative flows, 2+ exception flows, postconditions, FR/BR ids. | Can explain each flow and map it to the corresponding spec test. Superseded (29 Nov): UC-04 and UC-05 were rewritten so they match the API and the UI (Area 2 section, row 7); the rewritten documents were read by Shahzad. |
| 6 | Use case automation | `tests/team/e2e/specs/use-cases/uc04-view-balances.spec.ts` (5 tests, slots 30-39) and `uc05-team-directory.spec.ts` (5 tests, slots 40-49) | Reviewed both files; each test calls the API for postconditions, not only the screen. Slots do not overlap existing UC-01..03 slots. | Can explain why `LeaveApi.remainingDays()` and `api.call()` are used for postconditions instead of only asserting page text. Superseded (29 Nov): the specs were rewritten (date slot 30 moved to 43/42, `/api/team` read through `items`); the rewritten specs passed in browser run 8 and were read by Shahzad. |
| 7 | FR/BR traceability on unit tests | Class docstrings added to all 8 test classes in `test_services.py` with FR and BR ids from `tests/team/api/support/requirements.py` | Re-read each class docstring and cross-checked with requirements.py; ids are consistent with the e2e traceability CSV notation (BR1 not BR-1). | Can state which FR/BR each test class covers and why. |
| 8 | Traceability CSV update | `tests/team/e2e/reports/e2e_traceability.csv` — UC-04 and UC-05 rows appended (10 new rows) | Opened the CSV; confirmed header format matches existing rows, no commas in test names. | Counts: 46 rows before, 56 after. Superseded (29 Nov): the 10 hand-written rows were removed because the specs had not been run; the rows now come from browser run 8 (`render-reports.mjs`). |

### Things the member must be able to explain

- The SQLAlchemy InternalTraversal TypeError and why removing `--cov` was the fix.
- The 81 mutant categories and the two custom mutation operators.
- Each FR/BR id in the class docstrings and why it applies to that function.
- The `test_end_before_start` intentionally wrong assertion: what it does, why it's there, which PR it makes fail.
- The postcondition approach in UC-04 and UC-05 specs (API call after UI action).

---

### Area 3 (use cases, usability, accessibility, security, performance and recovery)

Member: Ibrahim. Tool for all rows: Claude Code (Claude Sonnet 5.5) running in VS Code
against a local clone of the repository.

Prompt that started the work (kept verbatim): "hey so look i am ibrahim and do my part of the
work end to end autonomously make a omplete harness and finish it end to end after everything
has beeen finished tell me will push the pr in the repo". The tool was also given
`tests/team/handoff/area3-claude.md`, `area3-human.md` and the project brief PDF.

| # | Purpose | Output | What was verified by running it | Checked by member |
| --- | --- | --- | --- | --- |
| 1 | Playwright harness | `tests/team/e2e/playwright.config.ts`, `support/` (API helper for postconditions, fixtures, date helpers, evidence recorder) | run as part of every spec below | Reviewed `playwright.config.ts` (workers:1, 60 s timeout, 4 projects), `support/api.ts` (LeaveApi, ACCOUNTS map), `fixtures.ts` (signIn, openApplyDialog helpers), `dates.ts` (workWindow slots), `record.ts` (evidence saving). Confirmed the config matches what the README describes. |
| 2 | Use case documents | `docs/team/use_cases/UC-01.md` to `UC-03.md` | flows traced to the source and to the passing tests | Read all three documents. Verified FR/BR ids against `tests/team/api/support/requirements.py`. Each document lists actor, preconditions, main flow, 2+ alternative flows, 2+ exception flows, and postconditions. UC-01 covers FR-01..05, UC-02 covers FR-07..10, UC-03 covers FR-11. |
| 3 | Use case automation | `specs/use-cases/uc01..uc03*.spec.ts`: one test per flow, postconditions read back through the API | full run, see the Playwright report; two flows were changed after the first run showed that the UI hint uses the wrong year (DEF-A3-01); the tests were changed to describe the real behaviour and the defect was recorded, not hidden | Read all three spec files. Each test calls `api.usedDays()` or `api.find()` after the UI action to confirm the server state matches the screen. DEF-A3-01 is documented as a `test.fail()` expected-failure test, not suppressed. 44/44 tests pass in the final run log. |
| 4 | Usability tests | `specs/usability/usability.spec.ts` (two task tests, keyboard test, two focus tests) | run; the date-order problem in the keyboard test was found by running it and fixed by measuring the order | Read `usability.spec.ts`. U-01 submits 13 days, asserts the error message, corrects to 5 days, asserts approval. U-03 probes date input order by typing a known value and reading it back (`dateOrder()`), then types in the detected order. U-04/U-05 verify focus moves into the dialog and Tab is trapped inside. |
| 5 | Accessibility scans and fix | `specs/accessibility/axe-scan.spec.ts`, `lighthouse-run.mjs`, `scripts/compare-a11y.mjs`; fix in `frontend/src/components/Modal.jsx`, `styles.css`, `pages/MyLeavePage.jsx`, `public/robots.txt` | axe and Lighthouse run before and after on the same data; usability tests run before and after | Read `axe-scan.spec.ts`, `Modal.jsx` (useRef, FOCUSABLE selector, focus-trap logic, aria-modal), `styles.css` (--muted token change, .sr-only), `MyLeavePage.jsx` (sr-only span). Verified before/after axe JSON: my-leave violations 6 → 0. Lighthouse before/after JSON: accessibility score 96 → 100 on three screens. |
| 6 | Access control checks | `specs/security/access-control.spec.ts`, `docs/team/access_matrix.md`; `tests/team/security/test_token_of_deactivated_user.py` | run; each check records its evidence | Read `access-control.spec.ts` (13 checks, AC-01..AC-13), `access_matrix.md` (expected decisions table), `access_results.md` (observed results with evidence file paths). Read `test_token_of_deactivated_user.py`; WK-08 is marked `@pytest.mark.xfail` with the reason that `/api/leave-types` does not call `current_user()`. |
| 7 | Dependency audit and passive scan | `pip-audit`, `npm audit` outputs under `tests/team/security/reports/`; ZAP passive run | tools run and outputs saved unedited | Read `pip_audit.json` (0 vulnerabilities, 57 packages), `npm_audit.json` (2 moderate via react-router, 0 high/critical), `alerts_summary.json` (0 High, 9 Medium, 63 Low, 10 Informational). Verified the ZAP alert table in `security.md` matches `alerts_summary.json`. |
| 8 | Performance | `tests/team/perf/leave_requests.js`, `run_perf.ps1`, `docs/team/performance.md` | limits written before the first run; four k6 runs with raw output saved | Read `leave_requests.js` (weekdayNumber unique-date logic, phase tag, thresholds on `op:create,phase:steady`), `run_perf.ps1` (4 load runs + 6 baseline snapshots), `performance.md` (p95 ≤ 500 ms limit, 4-run results table, interpretation). Checked that the limits section precedes the results section in the document. |
| 9 | Recovery test | `tests/team/recovery/` (pytest) | run; an early version failed because the Area 2 fixture kept one database session for the whole test, so the recovery tests use their own app fixture | Read `test_approval_recovery.py` (FlakyCommit class, 4 tests), `conftest.py` (per-test app context so each request gets its own SQLAlchemy session). Understood why the Area 2 shared fixture caused the fault injection not to roll back cleanly, and why the dedicated fixture fixes it. |
| 10 | Viva notes and documents | `docs/team/area3_viva_notes.md`, `docs/team/defects_area3.md`, `docs/team/security.md`, `docs/team/accessibility.md` | numbers copied from the saved tool output | Read `area3_viva_notes.md` (all five viva question sections), `defects_area3.md` (11 findings with severity and status), `security.md` (attack surface, 8 controls, ZAP table, dependency audit). Can state: 0 High ZAP alerts, DEF-A3-01 (wrong-year balance hint), A11Y-02/03 (focus management, fixed), WK-08 (deactivated token on /api/leave-types, xfail). |

### Things the member must be able to explain

See `docs/team/area3_viva_notes.md`. Anything in the table above that cannot be explained
without the tool should be read again or removed before submission.

### Area 2 (API testing and data generation) and shared test management

Member: Moez. Tools: Claude Code for the Area 2 work (19 Nov); Claude (Opus 5.5) in the
Claude app, working on the local repository, for the 29 Nov session. Prompts are kept in
the exported chats; the 29 Nov session started with "check what is remaining for this
project", then "do the stuff that can be done from my side and make a handoff file for
shazad", then "just do whatever is necessary to complete".

The "Checked by member" column records who read each output until they could explain it.

| # | Date | Purpose | Output | What was verified by running it | Checked by member |
| --- | --- | --- | --- | --- | --- |
| 1 | 19 Nov | Area 2 suite | `tests/team/api/` (spec, generator, 251 tests, coverage tracker, reports) | Full run 29 Nov: 245 passed, 6 xfailed; API coverage 100 % on all criteria | Checked by Moez: ran the suite on 29 Nov (245 passed, 6 xfailed) and can explain the generator, the coverage criteria and each weakness test. |
| 2 | 19 Nov | Handoff files | `tests/team/handoff/` | Read by each member before starting their area | Checked by Moez; each area owner read their own file. |
| 3 | 29 Nov | Status check against the brief | list of remaining work (chat only) | Each claim checked against the repository and the brief | Checked by Moez against the repository and the brief. |
| 4 | 29 Nov | Handoff for Shahzad | `tests/team/handoff/shahzad-remaining.md` | - | Checked by Moez and Shahzad. |
| 5 | 29 Nov | Found and reverted the merged PR #1 | revert commit on `main`; Shahzad's class docstrings re-applied on top | `test_services.py`: 40 passed + 1 failed before, 43 passed after | Checked by Moez and Shahzad: unit tests 43 passed after the revert. |
| 6 | 29 Nov | CI fixes after Shahzad's update | `ci.yml`: `--source=app` (the gate collected no data with `--source=app/services`), API test dependencies installed | Ran the coverage gate locally: 100 % statement and branch; before the change "No data to report" | Checked by Moez and Shahzad: coverage gate run locally at 100 %. |
| 7 | 29 Nov | UC-04 / UC-05 rewritten | `docs/team/use_cases/UC-04.md`, `UC-05.md`, `uc04-view-balances.spec.ts`, `uc05-team-directory.spec.ts` | API assumptions checked against the running backend (403 for another user's balance, `/api/team` shape, register without department); specs compile (`playwright test --list`); **browser run still to do** | Checked by Moez and Shahzad (owner): browser run 8 passed all UC-04/UC-05 flows. |
| 8 | 29 Nov | Moez's use cases | `docs/team/use_cases/UC-06.md`, `UC-07.md`, `uc06-admin-dashboard.spec.ts`, `uc07-register-account.spec.ts` | Same checks as row 7; browser run still to do | Checked by Moez: browser run 8 passed all UC-06/UC-07 flows; can explain each flow and its API read-back. |
| 9 | 29 Nov | New finding WK-13 | `docs/team/defects.md`, UC-05-E3 | `GET /api/team` lists "Unassigned" while the UI filter compares the label with an empty department (code read in `TeamPage.jsx`) | Checked by Moez: UC-05-E3 fails as expected in run 8. |
| 10 | 29 Nov | Shared documents | `docs/team/scope.md`, `test_plan.md`, `risk_register.md`, `estimation.md`, `defects.md`, `progress/`, `completion_report.md`, `traceability.md` | Figures copied from the saved tool output and from runs made in this session; traceability generated by `tests/team/scripts/build_traceability.py` | Checked by Moez, Shahzad and Ibrahim. |
| 11 | 29 Nov | Risk ids in the area reports | `R-?` replaced in `endpoint_weaknesses.md`, `github_issues.md`, `defects_area3.md` | `grep "R-?"` finds none | Checked by Moez. |
| 12 | 29 Nov | Diagnosed browser runs 6 and 7 | `uc01-apply-leave.spec.ts` (last past weekday), `usability.spec.ts` (date order and fallback), `support/dates.ts` | Read the Playwright error context of each failure; run 8 on Moez's machine: 71 of 71 passed | Checked by Moez: run 8 on his machine, 71 of 71 passed. |
| 13 | 29 Nov | Final report layout | `tests/team/scripts/build_report.py`, `render_report.py`, `make_report_figures.py`; the PDF | Rendered and checked page by page (title page, contents, captions, page numbers) | Checked by Moez: PDF read page by page. |
| 14 | 29 Nov | Actual effort | `docs/team/estimation.md` actuals reconstructed from chat session dates and commit times | Figures agreed by Moez; Ibrahim's marked as a guess | Checked by Moez; figures agreed by all three members. |


# Evidence

## Evidence index

| Evidence | Location |
| --- | --- |
| Unit tests | `tests/team/area1/` |
| API tests, spec, generator, reports | `tests/team/api/` |
| Browser tests (Playwright) and reports | `tests/team/e2e/` |
| Playwright HTML report | `tests/team/e2e/reports/html/index.html` |
| axe-core and Lighthouse before/after | `tests/team/e2e/reports/axe/, tests/team/e2e/reports/lighthouse/` |
| ZAP passive report | `tests/team/security/reports/zap/zap_passive_report.html` |
| Dependency audits | `tests/team/security/reports/` |
| k6 scripts and raw output | `tests/team/perf/` |
| Recovery tests | `tests/team/recovery/` |
| CI workflow | `.github/workflows/ci.yml` |
| Area 1 screenshots | `evidence/area1/` |
| GitHub Issues | <https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system/issues> |
| Pull requests (blocked PR #1, fix PR #2) | <https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system/pulls?q=is%3Apr> |

## Key screenshots

![SonarQube dashboard](../../evidence/area1/01-static-analysis/sonar-02-dashboard-top.png)

![SonarQube coverage per file](../../evidence/area1/01-static-analysis/sonar-10-coverage-per-file.png)

![Unit coverage: services.py 100 %](../../evidence/area1/02-unit-testing/unittest-04-services-py-100-percent.png)

![Mutation testing: 81 of 81 killed](../../evidence/area1/03-mutation-testing/mutation-01-all-81-killed-100-percent.png)

![CI: passing pull request](../../evidence/area1/04-ci-pipeline/ci-01-passing-pr-green-check.png)

![CI: blocked pull request](../../evidence/area1/04-ci-pipeline/ci-02-failing-pr-red-x.png)

