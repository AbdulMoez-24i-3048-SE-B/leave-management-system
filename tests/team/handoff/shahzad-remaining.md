# Shahzad: what is left (updated 29 Nov 2026, evening)

Your update (`470c63b`) is on `main`. On top of it, Moez's session changed these things
in or next to your area. Read them before the viva; you will be asked about them.

## What changed in your area, and why

| Change | Why | Where |
| --- | --- | --- |
| The merge of PR #1 was reverted | PR #1 is the PR that must stay **blocked**. It had been merged into `main` at 18:18, which left `test_end_before_start` asserting the wrong result and removed 32 lines of boundary tests. Your class docstrings were re-applied on top. | `tests/team/area1/test_services.py`: 43 passed after, 40 + 1 failed before |
| `--source=app/services` → `--source=app` in the coverage gate | coverage.py reads `--source` as a package or directory; `app/services` matched nothing, so the gate said "No data to report" and would always fail | `.github/workflows/ci.yml` (report still uses `--include=app/services.py`) |
| API test dependencies installed in CI | `tests/team/api` needs PyYAML, which is not in `backend/requirements.txt`; the new API step would fail on import | `.github/workflows/ci.yml` |
| UC-04 and UC-05 rewritten (still yours) | The specs read `reply.body.employees` but `/api/team` returns `items`; the department filter used `selectOption` but the UI has tabs; UC-04-E1 signed in first and then expected a redirect to `/login`; UC-04-E2 returned early, so it passed without checking anything; UC-05-E1/E2 repeated AC-02/AC-10, which count only once | `docs/team/use_cases/UC-04.md`, `UC-05.md`, the two spec files |
| Your 10 traceability rows removed | They said "pass" but the specs had never run. Results now only come from a recorded run (`render-reports.mjs`) | `tests/team/e2e/reports/e2e_traceability.csv` |
| UC-04 date slot 30 → 43 (UC-05 uses 42) | Slots 28–41 belong to the usability and security specs; the same dates would collide | spec files |

## Still to do (in order)

1. **SonarCloud in CI.** Add `sonar.organization` (and `sonar.projectKey` if different)
   to `sonar-project.properties` and the `SONAR_TOKEN` secret in GitHub → Settings →
   Secrets → Actions. Until then the SonarCloud step fails every run. If it cannot be set
   up today, say so in `docs/ci_pipeline.md` and show the local SonarQube evidence instead.
2. **Branch protection** on `main`: "Require status checks to pass before merging"; add
   the screenshot to `evidence/area1/04-ci-pipeline/`. This is what stops PR #1 being
   merged again; PR #1 must stay open (red) as the blocked-PR evidence.
3. **Correct your AI-use rows** in `docs/team/ai_use_record.md` (Area 1 section):
   - row 2 says "the main branch has no broken assertions": not true before the revert;
   - rows 5, 6 and 8 describe the first UC-04/UC-05 version and the CSV rows that were removed;
   - add a row for the rewrite (or point to Moez's rows 5–7) and fill "Checked by member"
     only after you have read the new files.
4. **Learn UC-04 and UC-05** as they are now: every flow, which API call checks each
   postcondition, and why UC-05-E3 is an expected failure (WK-13).
5. **Update `docs/ci_pipeline.md`** for the `--source=app` change and the installed API
   requirements.
6. **Hours**: fill your rows of the Actual column in `docs/team/estimation.md`.

## For whoever has the app running (anyone)

```powershell
backend\.venv\Scripts\python tests\team\scripts\reset_db.py
cd tests\team\e2e
npm test 2>&1 | Tee-Object reports\logs\run6_all_use_cases.txt
node scripts\render-reports.mjs
cd ..\..\..
backend\.venv\Scripts\python tests\team\scripts\build_traceability.py
```

Then update the browser row of `docs/team/completion_report.md` (section 1 and the
last supporting criterion in section 4). If a UC-04..UC-07 test fails, record what the
screen showed and fix the test or log a defect; do not mark it as passing by hand.

## Rules

- Commit your own work under your own name; commit history is checked.
- Do not add Claude or any AI as a co-author on commits or pull requests.
- Anything you submit you must be able to explain.
