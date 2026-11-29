# Test completion report

| | |
| --- | --- |
| System | LeaveDesk, baseline `b002faa`, tested build: `main` on 29 Nov 2026 |
| Period | 16–29 Nov 2026 |
| Plan | `docs/team/test_plan.md` v1.1 |

## 1. What was tested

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

## 2. What was not tested

- MySQL 8 (all runs use SQLite); behaviour of WK-05 and WK-10 may differ there.
- Browsers other than Chromium; mobile layouts.
- Load beyond five users, and soak or spike tests.
- Concurrent duplicate submission (WK-10) at the exact same instant; only sequential
  repeats and a failed-commit retry were tested.
- Frontend code was not analysed by SonarQube (backend only).

## 3. Deviations from the plan

| Deviation | Effect | Handling |
| --- | --- | --- |
| PR #1 (meant to stay blocked) was merged into `main` on 29 Nov | `main` red, boundary tests missing | Reverted the same day; suites rerun; branch protection to be enabled |
| UC-04..UC-07 written on the last day, run on 29 Nov | Runs 6 and 7 failed two older tests (UC-01-E5 on a Sunday, U-03 with this machine's date format) | Both tests corrected (commits `2ebccd0`, `186b4b3`); run 8: 71 of 71 passed; runs 6 and 7 logs kept |
| SonarCloud step added to CI without the organisation key and token | CI quality gate cannot complete until configured | Open action for Area 1 |
| Performance run vus1_run1 on a busy host | p95 994 ms against 500 ms | Disclosed in `performance.md`; second run 242 ms |

## 4. Exit criteria: actual vs target

| Id | Criterion | Target | Actual | Met? |
| --- | --- | --- | --- | --- |
| EC-1 | API coverage, all criteria incl. status codes | 100 % (37 / 37 status codes) | 100 % on all 8 criteria, 37 / 37 status codes | **Met** |
| EC-2 | Open defects of severity Major or above on BR1 or BR3 | 0 | 2 open: WK-04 (BR3, Major), DEF-A3-01 (BR1, Major) | **Not met** |
| EC-3 | p95 of create ≤ 500 ms (1 user) and ≤ 1000 ms (5 users), < 1 % unexpected failures, every run | 4 of 4 runs within both limits | 3 of 4 runs within both limits (vus1_run1: p95 994 ms); 0 % unexpected failures in all runs | **Not met** (1 run over) |
| - | Supporting: statement and branch coverage of `services.py` | 100 % | 100 % | Met |
| - | Supporting: mutation score | 100 % | 100 % (81 / 81, plus 4 / 4 custom) | Met |
| - | Supporting: requirements coverage | 100 % | 16 / 16 | Met |
| - | Supporting: every browser flow passing in the last recorded run | all | 71 of 71 in run 8, plus the 6 accessibility scans | Met |

## 5. Open defects

24 open of 29 (full list and triage in `docs/team/defects.md`). Open Major: WK-04, WK-05,
WK-10, DEF-A3-01, SEC-02, SEC-04, SEC-05, A11Y-01 (partly fixed). None Critical.

## 6. Residual risk per risk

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

## 7. Recommendation: **HOLD**

The release criteria are not all met. EC-1 is met, but EC-2 fails on two Major defects in
the two highest-risk rules (WK-04 on BR3, DEF-A3-01 on BR1), and EC-3 fails in one of four
runs. R-05 also stays High because WK-05 makes the admin queue fail with two filters.

Conditions to change the decision to **release**:

1. Fix WK-04 and DEF-A3-01 (both are small changes, see `docs/team/defects.md`), remove
   the expected-failure marks from their tests and see them pass in CI.
2. Fix WK-05 (one join), so R-05 drops to Low.
3. Rerun the 1-user k6 workload twice on an idle machine; both runs within 500 ms.
4. Keep the full Playwright suite passing after the fixes (it passed in run 8, 71 of 71).
