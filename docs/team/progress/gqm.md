# GQM: goal, questions, metrics

**Goal**: assess whether the leave-request module of LeaveDesk is ready to release, from
the point of view of the test team, in the local test environment.

| Question | Metric | Definition | Source |
| --- | --- | --- | --- |
| Q1 How many defects does the tested code hold? | Defect density | unique findings ÷ KLOC of the code they are in | `docs/team/defects.md`; backend size 0.955 KLOC (SonarQube ncloc), frontend 3.32 KLOC (non-blank lines of `frontend/src`, no SonarQube run on it) |
| Q2 Are all requirements tested? | Requirements coverage | requirement ids with at least one test ÷ 16 ids (FR-01..FR-12, BR1..BR4) | `docs/team/traceability.md` |
| Q3 Do fixes hold? | Reopen rate | defects reopened after being marked fixed ÷ defects marked fixed | `docs/team/defects.md`, GitHub Issues |
