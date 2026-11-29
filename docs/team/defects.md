# Defect log, triage, root cause analysis and Pareto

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

## 1. Log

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

## 2. Root cause analysis

### WK-04: a pending request that starts today cannot be cancelled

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

```mermaid
flowchart LR
    P[People] --> E((WK-04: pending request<br/>starting today<br/>cannot be cancelled))
    PR[Process] --> E
    C[Code] --> E
    T[Tools] --> E
    R[Requirements] --> E
    EN[Environment] --> E
    P --- p1[rule owner unclear between service and route]
    PR --- pr1[no review of rules against README]
    C --- c1["cancel: start_date <= today for every status"]
    C --- c2["create: only start < today rejected"]
    T --- t1[no BVA generator upstream]
    R --- r1["'already started' never defined"]
    EN --- en1[tests depend on the run date; upstream used fixed future dates]
```

- Corrective action: apply the date check to approved requests only
  (`if leave_request.status == "approved" and leave_request.start_date <= date.today()`),
  then remove the `xfail` mark from `test_wk04_...` so it guards the fix.
- Preventive action: keep 3-point BVA on every date rule (`today-1`, `today`, `today+1`) in
  the generator (`x-min-relative: today`), and define "started" once in `services.py`
  for both create and cancel.

### WK-05: the admin list answers 500 when department and search are combined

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

```mermaid
flowchart LR
    P[People] --> E((WK-05: admin list<br/>500 with department + q))
    PR[Process] --> E
    C[Code] --> E
    T[Tools] --> E
    R[Requirements] --> E
    EN[Environment] --> E
    P --- p1[filters added one at a time]
    PR --- pr1[no test for parameter combinations]
    C --- c1["two query.join(User) calls"]
    T --- t1["SQLite reports it; MySQL may report it differently"]
    R --- r1[query parameters not specified upstream]
    EN --- en1[UI sends one filter at a time, so it never showed]
```

- Corrective action: join `User` once when either `department` or `q` needs it (a flag
  set before the two filters), then remove the `xfail` mark from `test_wk05_...`.
- Preventive action: the generator produces pairwise combinations of optional query
  parameters for list endpoints; any 5xx in a generated case fails the suite.

The two Area 3 major findings (DEF-A3-01 and A11Y-02/03) have their own 5 Whys,
corrective and preventive actions in `docs/team/defects_area3.md`.

## 3. Pareto by category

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

```mermaid
xychart-beta
    title "Findings by category (bars) and cumulative % (line)"
    x-axis ["Security", "A11y/usability", "Input valid.", "Business rule", "Data integrity", "Reliability", "Performance"]
    y-axis "Findings / cumulative %" 0 --> 100
    bar [9, 7, 5, 4, 2, 1, 1]
    line [31, 55, 72, 86, 93, 97, 100]
```

Reading: three categories (security, accessibility/usability, input validation) hold 72 %
of the findings. Most security findings are configuration (headers, secret, rate limit)
rather than code paths, so one deployment-hardening change would close five of the nine.
The business-rule category is smaller but holds three of the four "Fix now" items, which is
why the release decision rests on it (completion report, EC-2).
