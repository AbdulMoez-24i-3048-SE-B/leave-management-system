"""Assembles the final report (docs/report/report.md) from the documents in the repository.

The PDF is made from this file with pandoc and headless Chrome, from docs/report/:

    python tests/team/scripts/make_report_figures.py
    python tests/team/scripts/build_report.py
    cd docs/report
    pandoc report.md -s --toc --toc-depth=2 --embed-resources --resource-path=. -c report.css -o report.html
    chrome --headless --no-pdf-header-footer --print-to-pdf=report.pdf report.html

Every chapter is an existing document; this script only puts them in order, adds a
title page and an evidence index, and moves each document's headings one level down
so that they sit under the chapter heading.
"""
import re
import subprocess
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "docs" / "report" / "report.md"
REPO_URL = "https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system"

MEMBERS = [
    ("Abdul Moez", "24I-3048", "Area 2: API testing and data generation; use cases UC-06, UC-07; shared documents"),
    ("Shahzad", "24I-3090", "Area 1: static analysis, white-box, mutation, CI; use cases UC-04, UC-05"),
    ("Ibrahim Ahmed", "24I-3093", "Area 3: use cases UC-01..UC-03, usability, accessibility, security, performance"),
]
SECTION = "B"

CHAPTERS = [
    ("System and scope", ["docs/team/scope.md"]),
    ("Test plan", ["docs/team/test_plan.md"]),
    ("Estimation", ["docs/team/estimation.md"]),
    ("Risk register and exit criteria", ["docs/team/risk_register.md"]),
    ("Traceability", ["docs/team/traceability.md", "docs/team/area3_traceability.md"]),
    ("Static analysis and metrics", ["docs/static_analysis.md"]),
    ("White-box unit testing", ["docs/whitebox_unit_testing.md"]),
    ("Mutation analysis", ["docs/mutation_analysis.md"]),
    ("CI quality gate", ["docs/ci_pipeline.md"]),
    ("API and integration testing", [
        "tests/team/api/README.md",
        "tests/team/api/reports/api_coverage.md",
        "tests/team/api/reports/endpoint_weaknesses.md",
    ]),
    ("Automated test data generation: constraint change", ["@code:tests/team/api/reports/constraint_change_demo.txt"]),
    ("Use cases", [f"docs/team/use_cases/UC-0{i}.md" for i in range(1, 8)]),
    ("Usability and accessibility", ["docs/team/accessibility.md", "docs/team/accessibility_before_after.md"]),
    ("Defensive security", ["docs/team/security.md", "docs/team/access_matrix.md", "docs/team/access_results.md"]),
    ("Performance and recovery", ["docs/team/performance.md", "tests/team/recovery/README.md"]),
    ("Defect management and root cause analysis", ["docs/team/defects.md", "docs/team/defects_area3.md"]),
    ("Monitoring: weekly progress and GQM", [
        "docs/team/progress/gqm.md", "docs/team/progress/week-1.md", "docs/team/progress/week-2.md",
    ]),
    ("Test completion report and release decision", ["docs/team/completion_report.md"]),
    ("AI-use record", ["docs/team/ai_use_record.md"]),
]

EVIDENCE_IMAGES = [
    ("SonarQube dashboard", "evidence/area1/01-static-analysis/sonar-02-dashboard-top.png"),
    ("SonarQube coverage per file", "evidence/area1/01-static-analysis/sonar-10-coverage-per-file.png"),
    ("Unit coverage: services.py 100 %", "evidence/area1/02-unit-testing/unittest-04-services-py-100-percent.png"),
    ("Mutation testing: 81 of 81 killed", "evidence/area1/03-mutation-testing/mutation-01-all-81-killed-100-percent.png"),
    ("CI: passing pull request", "evidence/area1/04-ci-pipeline/ci-01-passing-pr-green-check.png"),
    ("CI: blocked pull request", "evidence/area1/04-ci-pipeline/ci-02-failing-pr-red-x.png"),
]

EVIDENCE_LINKS = [
    ("Unit tests", "tests/team/area1/"),
    ("API tests, spec, generator, reports", "tests/team/api/"),
    ("Browser tests (Playwright) and reports", "tests/team/e2e/"),
    ("Playwright HTML report", "tests/team/e2e/reports/html/index.html"),
    ("axe-core and Lighthouse before/after", "tests/team/e2e/reports/axe/, tests/team/e2e/reports/lighthouse/"),
    ("ZAP passive report", "tests/team/security/reports/zap/zap_passive_report.html"),
    ("Dependency audits", "tests/team/security/reports/"),
    ("k6 scripts and raw output", "tests/team/perf/"),
    ("Recovery tests", "tests/team/recovery/"),
    ("CI workflow", ".github/workflows/ci.yml"),
    ("Area 1 screenshots", "evidence/area1/"),
    ("GitHub Issues", REPO_URL + "/issues"),
    ("Pull requests (blocked PR #1, fix PR #2)", REPO_URL + "/pulls?q=is%3Apr"),
]


def demote(text: str) -> str:
    """Moves every heading down one level, except inside fenced code blocks."""
    out, fenced = [], False
    for line in text.splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
        if not fenced and re.match(r"#{1,5} ", line):
            line = "#" + line
        out.append(line)
    return "\n".join(out)


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def main():
    head = git("rev-parse", "--short", "HEAD") or "unknown"
    parts = [
        "---",
        'title: "Software Quality Engineering Final Project"',
        'subtitle: "Automated testing of LeaveDesk, an open-source leave management MIS"',
        f'date: "{date.today():%d %B %Y}"',
        "---",
        "",
        "| | |",
        "| --- | --- |",
        "| Course | SE3002 Software Quality Engineering, Fall 2026 |",
        f"| Section | {SECTION} |",
        f"| Repository | <{REPO_URL}> |",
        "| Upstream | <https://github.com/Vardhan32/leave-management-system> (MIT) |",
        "| Baseline commit | `b002faa4b46ba2090489c200c61787551591c70d` (tag `baseline`) |",
        f"| Report built from | commit `{head}` |",
        "",
        "## Group and area ownership",
        "",
        "| Member | Roll number | Owns |",
        "| --- | --- | --- |",
    ]
    parts += [f"| {n} | {r} | {a} |" for n, r, a in MEMBERS]
    parts += ["", "Test management documents are shared by all three members.", ""]

    for number, (title, files) in enumerate(CHAPTERS, start=1):
        parts += ["", f"# {number}. {title}", ""]
        for name in files:
            if name.startswith("@code:"):
                path = ROOT / name[len("@code:"):]
                parts += [f"Source: `{path.relative_to(ROOT).as_posix()}`", "", "```text",
                          path.read_text(encoding="utf-8").rstrip(), "```", ""]
                continue
            path = ROOT / name
            parts += [f"*Source: `{name}`*", "", demote(path.read_text(encoding="utf-8")), ""]

    parts += ["", f"# {len(CHAPTERS) + 1}. Evidence", "", "## Evidence index", "",
              "| Evidence | Location |", "| --- | --- |"]
    parts += [f"| {label} | `{where}` |" if not where.startswith("http") else f"| {label} | <{where}> |"
              for label, where in EVIDENCE_LINKS]
    parts += ["", "## Key screenshots", ""]
    for label, image in EVIDENCE_IMAGES:
        parts += [f"![{label}](../../{image})", ""]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(parts) + "\n", encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
