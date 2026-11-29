# AI-use record

Every use of an AI tool in this project is listed here: tool, purpose, output, and what
was checked or changed. Prompts are kept. Each member adds rows for their own area.

The "Checked by member" column is for the member to fill in after reading the output
until they can explain it. A row without that is not finished.

## Area 1 (static analysis, unit testing, mutation testing, CI pipeline)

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

## Things the member must be able to explain

- The SQLAlchemy InternalTraversal TypeError and why removing `--cov` was the fix.
- The 81 mutant categories and the two custom mutation operators.
- Each FR/BR id in the class docstrings and why it applies to that function.
- The `test_end_before_start` intentionally wrong assertion: what it does, why it's there, which PR it makes fail.
- The postcondition approach in UC-04 and UC-05 specs (API call after UI action).

---

## Area 3 (use cases, usability, accessibility, security, performance and recovery)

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

## Things the member must be able to explain

See `docs/team/area3_viva_notes.md`. Anything in the table above that cannot be explained
without the tool should be read again or removed before submission.

## Area 2 (API testing and data generation) and shared test management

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
