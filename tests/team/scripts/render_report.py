"""Renders docs/report/report.md into the final PDF.

Layout: title page, table of contents, list of illustrations, then the chapters with
numbered headings, captioned tables and figures, and page numbers (roman for the
front matter, arabic for the body).

Needs: pandoc, Google Chrome or Chromium, and the Python packages beautifulsoup4,
pypdf and reportlab.

    python tests/team/scripts/render_report.py [output.pdf]
"""
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from io import BytesIO
from pathlib import Path

from bs4 import BeautifulSoup
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[3]
REPORT_DIR = ROOT / "docs" / "report"
SOURCE = REPORT_DIR / "report.md"
LOGO = REPORT_DIR / "fast-logo.png"
DEFAULT_OUT = ROOT / "deliverables" / "Project_24I-3048_24I-3090_24I-3093_B.pdf"

TITLE = "Automated Testing of LeaveDesk, an Open-Source Leave Management System"
SUBTITLE = "Software Quality Engineering (SE3002) Final Project"
MEMBERS = [("24I-3048", "Abdul Moez"), ("24I-3090", "Shahzad Ahmad"), ("24I-3093", "Ibrahim Ahmed")]
SECTION = "BSE-5B"
REPO_URL = "https://github.com/AbdulMoez-24i-3048-SE-B/leave-management-system"

CSS = """
@page { size: Letter; margin: 1in 1in 0.9in 1in; }
body { font-family: "Times New Roman", "Liberation Serif", Times, serif; font-size: 11pt;
       line-height: 1.35; color: #000; margin: 0; }
p { margin: 0 0 0.55em 0; text-align: left; }
h1 { font-size: 16pt; font-weight: bold; margin: 0 0 0.7em 0; page-break-before: always; }
h1.first { page-break-before: auto; }
h2 { font-size: 13pt; font-weight: bold; margin: 1.3em 0 0.5em 0; page-break-after: avoid; }
h3 { font-size: 11.5pt; font-weight: bold; margin: 1.1em 0 0.4em 0; page-break-after: avoid; }
h4, h5, h6 { font-size: 11pt; font-weight: bold; font-style: italic; margin: 0.9em 0 0.3em 0; }
ul { list-style: none; padding-left: 1.6em; margin: 0.2em 0 0.6em 0; }
ul > li { position: relative; margin: 0.1em 0; }
ul > li::before { content: "\\2756"; position: absolute; left: -1.3em; font-size: 9pt; top: 0.1em; }
ol { padding-left: 1.6em; margin: 0.2em 0 0.6em 0; }
table { border-collapse: collapse; width: 100%; margin: 0.8em 0 0.15em 0; font-size: 9.5pt;
        page-break-inside: auto; }
tr { page-break-inside: avoid; }
th, td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; text-align: left;
         overflow-wrap: anywhere; }
td code { overflow-wrap: anywhere; }
th { background: #d9d9d9; font-weight: normal; }
.caption { text-align: center; font-style: italic; font-size: 9.5pt; margin: 0.15em 0 1em 0; }
code { font-family: "Courier New", "Liberation Mono", monospace; font-size: 9pt; }
pre { font-family: "Courier New", "Liberation Mono", monospace; font-size: 8.5pt;
      white-space: pre-wrap; word-break: break-word; border: 1px solid #999; padding: 6px 8px;
      background: #f5f5f5; }
img { max-width: 100%; display: block; margin: 0.8em auto 0.15em auto; page-break-inside: avoid; }
figure { margin: 0; page-break-inside: avoid; }
figcaption { display: none; }
a { color: #000; text-decoration: none; }
.source { font-size: 9pt; color: #333; font-style: italic; text-align: left; }
.mk { font-size: 1px; color: #fff; }
blockquote { margin: 0.4em 0 0.6em 1.2em; font-style: italic; }
"""

FRONT_CSS = """
@page { size: Letter; margin: 1in; }
body { font-family: "Times New Roman", "Liberation Serif", Times, serif; font-size: 11pt;
       color: #000; margin: 0; }
.title-page { text-align: center; page-break-after: always; }
.title-page h1 { font-size: 20pt; font-weight: normal; line-height: 1.3; margin: 0.4in 0 0.15in 0; }
.title-page .subtitle { font-size: 13pt; margin-bottom: 0.35in; }
.title-page img { width: 2.6in; margin: 0 auto 0.45in auto; display: block; }
.title-page p { margin: 0.12in 0; font-size: 12pt; }
.title-page .block { margin-top: 0.35in; }
.list-page { page-break-after: always; }
.list-page h2 { text-align: center; font-size: 14pt; margin: 0 0 0.25in 0; }
.entry { display: flex; align-items: baseline; font-size: 10.5pt; line-height: 1.55; }
.entry .text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 88%; }
.entry .dots { flex: 1; overflow: hidden; white-space: nowrap; margin: 0 3px; font-weight: normal; }
.entry .dots::after { content: "................................................................................................................................................................................................................................................"; letter-spacing: 1px; }
.entry.l1 { font-weight: bold; }
.entry.l2 { padding-left: 0.3in; }
.entry.group { font-weight: bold; margin-top: 0.08in; }
.entry.item { padding-left: 0.3in; }
"""


def find_chrome() -> str:
    for name in (os.environ.get("CHROME"), "google-chrome", "chromium", "chromium-browser", "chrome",
                 r"C:\Program Files\Google\Chrome\Application\chrome.exe"):
        if name and (shutil.which(name) or Path(name).exists()):
            return shutil.which(name) or name
    sys.exit("Chrome or Chromium not found; set CHROME to its path")


def print_pdf(chrome: str, html_file: Path, pdf_file: Path):
    subprocess.run(
        [chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
         f"--print-to-pdf={pdf_file}", html_file.as_uri()],
        check=True, capture_output=True,
    )


def build_body(tmp: Path):
    """Returns the body HTML and the list of headings and captions with their marker ids."""
    fragment = subprocess.run(
        ["pandoc", str(SOURCE), "-f", "markdown", "-t", "html5", "--resource-path", str(REPORT_DIR),
         "--embed-resources", "--standalone", "--metadata", "title=report"],
        check=True, capture_output=True, text=True, cwd=REPORT_DIR,
    ).stdout
    soup = BeautifulSoup(fragment, "html.parser")
    body = soup.body
    header = body.find("header", id="title-block-header")
    if header:
        header.decompose()

    entries = []  # (kind, level, text, marker)
    counters = [0, 0, 0]
    tables = figures = 0
    current = {1: "", 2: "", 3: ""}
    first_h1 = True

    def marker(n):
        tag = soup.new_tag("span", attrs={"class": "mk"})
        tag.string = f"@@M{n:04d}@@"
        return tag

    for el in list(body.find_all(["h1", "h2", "h3", "table", "img"])):
        if el.name in ("h1", "h2", "h3"):
            level = int(el.name[1])
            counters[level - 1] += 1
            for i in range(level, 3):
                counters[i] = 0
            if level == 1:
                tables = figures = 0
            number = ".".join(str(c) for c in counters[:level])
            text = el.get_text(" ", strip=True)
            text = re.sub(r"^\d+(\.\d+)*\.?\s+(?=[A-Za-z])", "", text)  # drop numbers the source documents carried
            current[level] = text
            for deeper in range(level + 1, 4):
                current[deeper] = ""
            el.clear()
            el.append(f"{number}{'.' if level == 1 else ''} {text}")
            if level == 1 and first_h1:
                el["class"] = el.get("class", []) + ["first"]
                first_h1 = False
            n = len(entries)
            el.insert(0, marker(n))
            entries.append(("heading", level, f"{number}{'.' if level == 1 else ''} {text}", n))
        elif el.name == "table":
            tables += 1
            label = current[3] or current[2] or current[1]
            text = f"Table {counters[0]}.{tables} {label}"
            cap = soup.new_tag("p", attrs={"class": "caption"})
            n = len(entries)
            cap.append(marker(n))
            cap.append(text)
            el.insert_after(cap)
            entries.append(("table", 0, text, n))
        elif el.name == "img":
            figures += 1
            alt = el.get("alt") or current[3] or current[2]
            text = f"Figure {counters[0]}.{figures} {alt}"
            cap = soup.new_tag("p", attrs={"class": "caption"})
            n = len(entries)
            cap.append(marker(n))
            cap.append(text)
            anchor = el.find_parent("figure") or el
            anchor.insert_after(cap)
            entries.append(("figure", 0, text, n))

    for col in body.find_all("colgroup"):  # pandoc's equal widths squeeze the long columns
        col.decompose()

    for p in body.find_all("p"):
        em = p.find("em")
        if em and em.get_text().startswith("Source:") and len(p.get_text()) == len(em.get_text()):
            p["class"] = p.get("class", []) + ["source"]

    page = f"<!DOCTYPE html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body.decode_contents()}</body></html>"
    path = tmp / "body.html"
    path.write_text(page, encoding="utf-8")
    return path, entries


def marker_pages(pdf: Path) -> dict:
    pages = {}
    for i, page in enumerate(PdfReader(str(pdf)).pages, start=1):
        for m in re.findall(r"@@M(\d{4})@@", page.extract_text() or ""):
            pages.setdefault(int(m), i)
    return pages


def build_front(tmp: Path, entries, pages) -> Path:
    def entry(cls, text, page):
        return (f"<div class='entry {cls}'><span class='text'>{html.escape(text)}</span>"
                f"<span class='dots'></span><span>{page}</span></div>")

    members = "".join(f"<p>Member {i} - {r} {html.escape(n)}</p>" for i, (r, n) in enumerate(MEMBERS, 1))
    title = f"""
    <div class='title-page'>
      <h1>{html.escape(TITLE)}</h1>
      <div class='subtitle'>{html.escape(SUBTITLE)}</div>
      <img src='{LOGO.as_uri()}' alt='FAST NUCES'>
      <p>National University of Computer and Emerging Sciences, Islamabad</p>
      <div class='block'><p>Submitted by</p>{members}</div>
      <div class='block'><p>Section: {SECTION}</p><p>{html.escape(REPO_URL)}</p></div>
      <div class='block'><p>{date.today():%B %d, %Y}</p></div>
    </div>"""

    toc = ["<div class='list-page'><h2>Table Of Contents</h2>"]
    for kind, level, text, n in entries:
        if kind == "heading" and level <= 2:
            toc.append(entry(f"l{level}", text, pages.get(n, "")))
    toc.append("</div>")

    lists = ["<div class='list-page'><h2>List Of Illustrations</h2>"]
    chapter = None
    for kind, level, text, n in entries:
        if kind == "heading" and level == 1:
            chapter = (text, n)
        elif kind in ("table", "figure"):
            if chapter:
                lists.append(entry("group", chapter[0], pages.get(chapter[1], "")))
                chapter = None
            lists.append(entry("item", text, pages.get(n, "")))
    lists.append("</div>")

    page = (f"<!DOCTYPE html><html><head><meta charset='utf-8'><style>{FRONT_CSS}</style></head><body>"
            f"{title}{''.join(toc)}{''.join(lists)}</body></html>")
    path = tmp / "front.html"
    path.write_text(page, encoding="utf-8")
    return path


def roman(n: int) -> str:
    out = ""
    for value, digits in ((10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i")):
        while n >= value:
            out += digits
            n -= value
    return out


def stamp(reader: PdfReader, writer: PdfWriter, labels):
    for page, label in zip(reader.pages, labels):
        if label:
            buffer = BytesIO()
            width = float(page.mediabox.width)
            c = canvas.Canvas(buffer, pagesize=(width, float(page.mediabox.height)))
            c.setFont("Times-Roman", 10)
            c.drawCentredString(width / 2, 0.45 * 72, label)
            c.save()
            buffer.seek(0)
            page.merge_page(PdfReader(buffer).pages[0])
        writer.add_page(page)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT
    chrome = find_chrome()
    with tempfile.TemporaryDirectory() as name:
        tmp = Path(name)
        body_html, entries = build_body(tmp)
        body_pdf = tmp / "body.pdf"
        print_pdf(chrome, body_html, body_pdf)
        pages = marker_pages(body_pdf)
        last = 1
        for entry in entries:  # an entry whose marker was not found sits on the page of the one before
            last = pages.setdefault(entry[3], last)

        front_pdf = tmp / "front.pdf"
        print_pdf(chrome, build_front(tmp, entries, pages), front_pdf)

        writer = PdfWriter()
        front, body = PdfReader(str(front_pdf)), PdfReader(str(body_pdf))
        stamp(front, writer, [""] + [roman(i) for i in range(2, len(front.pages) + 1)])
        stamp(body, writer, [str(i) for i in range(1, len(body.pages) + 1)])
        offset = len(front.pages)
        parents = {}
        for kind, level, text, n in entries:
            if kind == "heading" and n in pages and level <= 2:
                parent = parents.get(level - 1) if level > 1 else None
                parents[level] = writer.add_outline_item(text, offset + pages[n] - 1, parent=parent)
        writer.add_metadata({"/Title": TITLE, "/Author": ", ".join(n for _, n in MEMBERS)})
        out.parent.mkdir(parents=True, exist_ok=True)
        with open(out, "wb") as f:
            writer.write(f)
    print(f"wrote {out} ({offset} front pages + {len(body.pages)} body pages)")


if __name__ == "__main__":
    main()
