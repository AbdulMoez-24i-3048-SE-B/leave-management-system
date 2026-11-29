"""Draws the Pareto chart and the two fishbone diagrams used in the report.

    python tests/team/scripts/make_report_figures.py

Writes PNG files to docs/report/. The data is the same as in docs/team/defects.md.
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

OUT = Path(__file__).resolve().parents[3] / "docs" / "report"

PARETO = [
    ("Security", 9),
    ("Accessibility /\nusability", 7),
    ("Input\nvalidation", 5),
    ("Business\nrule", 4),
    ("Data\nintegrity", 2),
    ("Reliability", 1),
    ("Performance", 1),
]

FISHBONES = {
    "fishbone-wk04.png": (
        "WK-04: pending request\nstarting today cannot\nbe cancelled",
        {
            "People": ["rule owner unclear between\nservice and route"],
            "Process": ["rules not reviewed\nagainst the README"],
            "Code": ["cancel: start_date <= today\nfor every status", "create: only start < today\nrejected"],
            "Tools": ["no BVA generator\nupstream"],
            "Requirements": ["'already started'\nnever defined"],
            "Environment": ["upstream tests used\nfixed future dates"],
        },
    ),
    "fishbone-wk05.png": (
        "WK-05: admin list\nanswers 500 with\ndepartment + q",
        {
            "People": ["filters added\none at a time"],
            "Process": ["no test for parameter\ncombinations"],
            "Code": ["two query.join(User)\ncalls"],
            "Tools": ["SQLite reports an\nambiguous column"],
            "Requirements": ["query parameters not\nspecified upstream"],
            "Environment": ["UI sends one filter\nat a time"],
        },
    ),
}


def pareto():
    labels = [c for c, _ in PARETO]
    counts = [n for _, n in PARETO]
    total = sum(counts)
    cumulative, running = [], 0
    for n in counts:
        running += n
        cumulative.append(round(running * 100 / total))

    fig, ax = plt.subplots(figsize=(9, 4.8))
    bars = ax.bar(labels, counts, color="#4C72B0")
    ax.set_ylabel("Findings")
    ax.set_ylim(0, max(counts) + 2)
    for bar, n in zip(bars, counts):
        ax.text(bar.get_x() + bar.get_width() / 2, n + 0.15, str(n), ha="center", fontsize=9)

    line_axis = ax.twinx()
    line_axis.plot(labels, cumulative, color="#C44E52", marker="o")
    line_axis.axhline(80, color="#888888", linestyle="--", linewidth=0.8)
    line_axis.set_ylim(0, 112)
    line_axis.set_ylabel("Cumulative %")
    for x, y in zip(labels, cumulative):
        line_axis.text(x, y + 4, f"{y}%", ha="center", fontsize=8, color="#C44E52",
                       bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none"))

    ax.set_title(f"Pareto of findings by category ({total} unique findings)")
    ax.tick_params(axis="x", labelsize=8)
    fig.tight_layout()
    fig.savefig(OUT / "pareto.png", dpi=160)
    plt.close(fig)


def fishbone(filename, effect, causes):
    fig, ax = plt.subplots(figsize=(11, 5.2))
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 6)
    ax.axis("off")

    spine_y = 3
    ax.annotate("", xy=(8.3, spine_y), xytext=(0.4, spine_y),
                arrowprops=dict(arrowstyle="-|>", lw=2, color="black"))
    ax.text(9.6, spine_y, effect, ha="center", va="center", fontsize=10, weight="bold",
            bbox=dict(boxstyle="round,pad=0.5", fc="#F2D7D5", ec="#C44E52"))

    names = list(causes)
    top, bottom = names[:3], names[3:]
    for row, (group, y_end, offset) in enumerate(((top, 5.4, 1), (bottom, 0.6, -1))):
        for i, name in enumerate(group):
            x_spine = 2.3 + i * 2.3
            x_end = x_spine - 1.1
            ax.plot([x_end, x_spine], [y_end, spine_y], color="black", lw=1.2)
            ax.text(x_end, y_end + 0.25 * offset, name, ha="center",
                    va="bottom" if offset > 0 else "top", fontsize=10, weight="bold")
            for j, cause in enumerate(causes[name]):
                t = 0.35 + j * 0.3
                cx = x_end + (x_spine - x_end) * t
                cy = y_end + (spine_y - y_end) * t
                ax.plot([cx - 0.25, cx], [cy, cy], color="#555555", lw=0.8)
                ax.text(cx - 0.3, cy, cause, ha="right", va="center", fontsize=7.5)

    fig.tight_layout()
    fig.savefig(OUT / filename, dpi=160)
    plt.close(fig)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pareto()
    for filename, (effect, causes) in FISHBONES.items():
        fishbone(filename, effect, causes)
    print("figures written to", OUT)


if __name__ == "__main__":
    main()
