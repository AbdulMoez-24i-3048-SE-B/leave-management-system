# System and test scope

## 1. System under test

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

## 2. Workflows

| | Starting condition | User action | Expected outcome |
| --- | --- | --- | --- |
| W1 Apply for leave | Employee signed in, 12 casual days left, no overlapping request | Submits Casual leave Mon–Wed next March with a reason of 10+ characters | 201; request stored as `pending` with `days = 3`; balance unchanged |
| W2 Review leave | Admin signed in, the W1 request is pending | Approves it (or rejects it with a note) | 200; status `approved` and `used_days` grows by 3 (reject: status `rejected`, balance unchanged) |
| Cancel (part of W1/W2 state model) | Employee signed in, own request pending or approved and not started | Cancels it | Status `cancelled`; approved days are returned to the balance |

### Shared records

| Record | W1 Apply | W2 Review | Cancel |
| --- | --- | --- | --- |
| `LeaveBalance.used_days` | reads (remaining balance limits the request, BR1) | writes (+days on approval) | writes (-days when an approved request is cancelled) |
| `LeaveRequest.status` | creates `pending`; reads others for the overlap rule (BR4) | changes `pending` → `approved` / `rejected` | changes `pending` / `approved` → `cancelled` |

## 3. Requirements, business rules and roles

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

## 4. Test basis and assumptions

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

## 5. Install, start, seed, reset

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

## 6. Area ownership

| Area | Owner | Main evidence |
| --- | --- | --- |
| 1 Static analysis, white-box, mutation, CI | Shahzad | `docs/static_analysis.md`, `docs/whitebox_unit_testing.md`, `docs/mutation_analysis.md`, `docs/ci_pipeline.md`, `tests/team/area1/` |
| 2 API testing and data generation | Moez | `tests/team/api/`, `tests/team/api/reports/` |
| 3 Use cases, usability, accessibility, security, performance | Ibrahim | `docs/team/` (Area 3 files), `tests/team/e2e/`, `tests/team/perf/`, `tests/team/recovery/`, `tests/team/security/` |
| Use cases (two per member) | Ibrahim UC-01..03 (three), Shahzad UC-04, UC-05, Moez UC-06, UC-07 | `docs/team/use_cases/` |
| Test management (shared) | all three; drafted by Moez | this folder |
