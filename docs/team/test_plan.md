# Test plan

| | |
| --- | --- |
| System | LeaveDesk at baseline `b002faa` (see `docs/team/scope.md`) |
| Version of this plan | 1.1, 29 Nov 2026 (change log at the end) |
| Authors | Moez (draft), Shahzad, Ibrahim (review) |

## 1. Scope

**In scope**: the leave-request module: W1 Apply, W2 Review, Cancel, and the screens and
endpoints that read the shared records (balances, dashboards, team directory, register).
Server-side business logic in `backend/app/services.py` and `models.LeaveBalance`;
the ten operations in `tests/team/api/spec/openapi.yaml`; the React screens `/login`,
`/register`, `/`, `/leave`, `/approvals`, `/team`.

**Out of scope**: the MySQL deployment path (tests use SQLite), email or notifications
(none exist), the upstream test suite (`backend/tests/`), production hosting, browsers
other than Chromium, mobile layouts, load beyond five users.

## 2. Approach by risk level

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

## 3. Roles

| Member | Role |
| --- | --- |
| Shahzad | Area 1 owner (static analysis, unit, mutation, CI); use cases UC-04, UC-05 |
| Moez | Area 2 owner (API tests, OpenAPI spec, generator); use cases UC-06, UC-07; test manager for the shared documents; repository owner (merges PRs) |
| Ibrahim | Area 3 owner (use cases UC-01..UC-03, usability, accessibility, security, performance, recovery) |

## 4. Environment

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

## 5. Test data

- Synthetic only. Seed: 10 users (1 admin, 9 employees in 6 departments), balances and
  28 requests with dates relative to the day of seeding (`flask --app run:app seed-db`).
- API test data: `tests/team/api/generated/cases.json`, produced by
  `tests/team/api/generator/generate_cases.py` from the OpenAPI spec; date tokens such as
  `{today-1}` are resolved at run time.
- Browser tests use dates in reserved "slots" next year (`support/dates.ts`) so they never
  meet the seed; tests that must use the current year look up a free weekday at run time.
- Accounts: `demo@leavedesk.in` / `demo1234`, `rohan.iyer@leavedesk.in` / `demo1234`,
  `admin@leavedesk.in` / `admin1234`. UC-07 registers new `@example.test` users each run.

## 6. Schedule

| Dates | Milestone | Owner |
| --- | --- | --- |
| 16–19 Nov | Repository, baseline, workflows, requirements; Area 2 spec, generator and API suite | Moez |
| 19–21 Nov | SonarQube, unit tests, mutation, CI pipeline; blocked PR and fix PR | Shahzad |
| 22–27 Nov | Use cases, Playwright, usability, accessibility, security, performance, recovery | Ibrahim |
| 26 Nov | Area 1 evidence | Shahzad |
| 29 Nov | Merge all areas, remaining use cases, shared documents, completion report, package | all |
| Viva | Rerun of selected tests, live task | all |

## 7. Criteria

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

## 8. Risks to the plan

Project risks R-13..R-16 in `docs/team/risk_register.md`.

## 9. Change log

| Date | Change |
| --- | --- |
| 19 Nov | 1.0: workflows, requirement ids and Area 2 approach (recorded in `tests/team/api/README.md`) |
| 29 Nov | 1.1: written up as one document; use cases raised to seven (UC-06, UC-07 added for Moez); EC-1..EC-3 fixed as release criteria; suspension applied once (PR #1 merged by mistake, `main` red, reverted the same day) |
