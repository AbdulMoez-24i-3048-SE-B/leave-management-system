# Progress report, week 1 (16–22 Nov 2026)

## Planned vs done

| Planned (test plan §6) | Status | Evidence |
| --- | --- | --- |
| Repository, baseline tag, workflows, requirement ids | Done 19 Nov (tag only on 29 Nov) | `tests/team/api/README.md`, commit `4e081a2` |
| Area 2: OpenAPI spec, generator, API suite | Done 19 Nov | `tests/team/api/` |
| Area 1: SonarQube, unit tests, mutation, CI | Done 21 Nov | `docs/static_analysis.md`, `docs/whitebox_unit_testing.md`, `docs/mutation_analysis.md`, `docs/ci_pipeline.md` |
| Area 1: blocked PR and fix PR | Branches pushed 21 Nov | `area1/weaken-balance-check`, `area1/all-gates-pass` |
| Area 3 started | Not started (planned from 22 Nov) | - |
| Shared documents | Not started | - |

## Deviations

- The CI pipeline took far longer than planned: pytest-cov crashed with SQLAlchemy's
  C extensions on the Linux runner (series of fix commits on 21 Nov). Risk R-14 occurred.
- The `baseline` tag was not created in week 1; it was added on 29 Nov (points at
  `b002faa`, the upstream commit the group forked from).

## Control actions

- Coverage moved from pytest-cov to `coverage run` so the gate could stay; CI pinned to
  Python 3.11 (Area 1).
- Area 3 kept its start date; the handoff files were written so it could start without
  waiting for the Area 1 merge.

## GQM metrics (definitions in `gqm.md`)

| Metric | Value | Reading in context |
| --- | --- | --- |
| Defect density | 12 findings (WK-01..WK-12) ÷ 0.955 KLOC = **12.6 per KLOC** (backend) | High for a small codebase, but 5 of the 12 are Trivial/Minor input-validation contract issues found by the generator; only WK-04 and WK-05 are Major. |
| Requirements coverage | **16 of 16 (100 %)** at API level | All ids have API tests; browser coverage still 0 because Area 3 had not started. |
| Reopen rate | **0 %** (0 fixed, 0 reopened) | Nothing fixed yet, so the metric carries no information this week. |
