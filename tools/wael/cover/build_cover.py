#!/usr/bin/env python3
"""Wael Academy book cover: Book Cover.png template + niveau / matière / cours / logo.

Single cover:
    python build_cover.py --niveau "باكالوريا إقتصاد و تصرف" --matiere "إعلامية" \
        --cours "TP1 création base de données" --logo "خطوة بخطوة.png" --out work/cover-test/cover
Writes <out>.html, <out>.pdf (A4, 1 page) and <out>.png. --cours is optional (line omitted);
--label changes the "الدرس:" prefix (e.g. "الامتحان:"); --prepend book.pdf makes the cover page 1
of that PDF (re-running replaces the old cover instead of adding a second one).

Batch: import render_covers(jobs) — one browser, one page, DOM refilled per cover.

Layout (fractions of the 1414x2000 template height):
  green band 27.4%-35.9%  -> niveau   (Lalezar)
  red band   37.5%-43.1%  -> matière  (FC Albert Arabic)
  below red  ~44.5%       -> "الدرس: <cours>" (FC Albert Arabic)
  below that ~52%-80%     -> programme logo from logos/
Fonts: put the FC Albert Arabic file in tools/wael/cover/fonts/ (any of the names in
FONT_FILES); until then a Cairo Black fallback is used.
Background: bg.jpg (JPEG of Book Cover.png, keeps each PDF small); regenerate it if the
template changes.
"""
import argparse, html, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[3]
HERE = pathlib.Path(__file__).resolve().parent
TEMPLATE = HERE / "bg.jpg"
LOGOS = ROOT / "logos"
FONT_FILES = ["FCAlbertArabic-Bold.ttf", "FC-Albert-Arabic-Bold.ttf", "FCAlbertArabic-Bold.otf",
              "FCAlbertArabic.ttf", "FC Albert Arabic Bold.ttf"]

PAGE = """<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Lalezar&family=Cairo:wght@800;900&display=block" rel="stylesheet">
<style>
@font-face {{ font-family: "FC Albert Arabic"; font-weight: 700;
  src: local("FC Albert Arabic Bold"), local("FC Albert Arabic"){albert_src}; }}
@page {{ size: A4; margin: 0; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 210mm; height: 297mm; }}
.cover {{ position: relative; width: 210mm; height: 297mm; overflow: hidden;
  background: url("{bg}") center / 100% 100% no-repeat; color: #fff; }}
.band {{ position: absolute; left: 0; right: 0; display: flex; align-items: center;
  justify-content: center; text-align: center; white-space: nowrap; padding: 0 8mm; }}
.niveau {{ top: 27.4%; height: 8.5%; font-family: "Lalezar", "Cairo", sans-serif;
  font-size: 19mm; line-height: 1; padding-top: 1.6mm;
  text-shadow: 0 .6mm 1.2mm rgba(0,0,0,.45); }}
.matiere {{ top: 37.5%; height: 5.6%; font-family: "FC Albert Arabic", "Cairo", sans-serif;
  font-weight: 900; font-size: 10mm; line-height: 1.6; padding-bottom: 1.2mm; text-shadow: 0 .4mm 1mm rgba(0,0,0,.35); }}
.cours {{ top: 44.6%; height: 5%; font-family: "FC Albert Arabic", "Cairo", sans-serif;
  font-weight: 800; font-size: 8.5mm; line-height: 1.1; gap: 3mm; }}
.band[hidden] {{ display: none; }}
.cours .lbl {{ white-space: nowrap; }}
.cours .name {{ unicode-bidi: isolate; }}
.logo {{ position: absolute; top: 52%; height: 27%; left: 0; right: 0;
  display: flex; justify-content: center; }}
.logo img {{ height: 100%; width: auto; filter: drop-shadow(0 1.5mm 3mm rgba(0,0,0,.5)); }}
</style></head>
<body><div class="cover">
  <div class="band niveau"><span class="fit" id="niveau">{niveau}</span></div>
  <div class="band matiere"><span class="fit" id="matiere">{matiere}</span></div>
  <div class="band cours" id="cours-band"{cours_hidden}><span class="fit"><span class="lbl" id="lbl">{label}</span> <span class="name" id="cours" dir="{cours_dir}">{cours}</span></span></div>
  <div class="logo"><img id="logo" src="{logo}" alt=""></div>
</div>
<script>
// shrink any line that is wider than its band
window.fitText = () => document.querySelectorAll('.band').forEach(b => {{
  b.style.fontSize = '';
  const s = b.querySelector('.fit'), max = b.clientWidth - 16 * 3.78;
  let fs = parseFloat(getComputedStyle(b).fontSize);
  while (s.getBoundingClientRect().width > max && fs > 8) {{ fs -= 1; b.style.fontSize = fs + 'px'; }}
}});
// refill the page for the next cover (batch mode)
window.fillCover = async (c) => {{
  document.getElementById('niveau').textContent = c.niveau;
  document.getElementById('matiere').textContent = c.matiere;
  document.getElementById('lbl').textContent = c.label || 'الدرس:';
  document.getElementById('cours').textContent = c.cours || '';
  document.getElementById('cours').dir = c.cours_dir;
  document.getElementById('cours-band').hidden = !c.cours;
  const img = document.getElementById('logo');
  if (img.src !== c.logo) {{ img.src = c.logo; await img.decode(); }}
  await document.fonts.ready;
  fitText();
}};
</script>
</body></html>"""


def is_latin(s):
    return sum(c.isascii() and c.isalpha() for c in s) > len(s) / 2


def logo_uri(logo):
    p = pathlib.Path(logo)
    return (p if p.is_absolute() else LOGOS / logo).resolve().as_uri()


def page_html(niveau="", matiere="", cours="", logo="خطوة بخطوة.png", label="الدرس:"):
    font = next((HERE / "fonts" / f for f in FONT_FILES if (HERE / "fonts" / f).exists()), None)
    return font, PAGE.format(
        bg=TEMPLATE.as_uri(), logo=logo_uri(logo),
        albert_src=f', url("{font.as_uri()}")' if font else "",
        niveau=html.escape(niveau), matiere=html.escape(matiere), cours=html.escape(cours),
        label=html.escape(label),
        cours_hidden="" if cours else " hidden", cours_dir="ltr" if is_latin(cours) else "rtl")


def render_covers(jobs, html_dir, png=True, progress=None):
    """jobs: dicts with niveau, matiere, cours (optional), logo, out (path without suffix)."""
    font, page = page_html()
    print("font:", font.name if font else "FC Albert Arabic not found -> Cairo fallback")
    html_dir = pathlib.Path(html_dir)
    html_dir.mkdir(parents=True, exist_ok=True)
    shell = html_dir / "_cover_shell.html"
    shell.write_text(page, encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 794, "height": 1123})
        pg.goto(shell.as_uri(), wait_until="networkidle")
        for i, j in enumerate(jobs):
            out = pathlib.Path(j["out"])
            out.parent.mkdir(parents=True, exist_ok=True)
            cours = j.get("cours", "")
            pg.evaluate("c => fillCover(c)", {
                "niveau": j["niveau"], "matiere": j["matiere"], "cours": cours, "label": j.get("label", "الدرس:"),
                "cours_dir": "ltr" if is_latin(cours) else "rtl", "logo": logo_uri(j["logo"])})
            pg.pdf(path=str(out.with_suffix(".pdf")), format="A4", print_background=True,
                   margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
            if png:
                pg.screenshot(path=str(out.with_suffix(".png")))
            if progress:
                progress(i + 1, len(jobs), out)
        b.close()


def build(niveau, matiere, cours, logo, out, label="الدرس:", prepend=None):
    out = pathlib.Path(out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    font, page = page_html(niveau, matiere, cours, logo, label)
    htm = out.with_suffix(".html")
    htm.write_text(page, encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 794, "height": 1123}, device_scale_factor=2)
        pg.goto(htm.as_uri(), wait_until="networkidle")
        pg.evaluate("async () => { await document.fonts.ready; fitText(); }")
        pg.pdf(path=str(out.with_suffix(".pdf")), format="A4", print_background=True,
               margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        pg.screenshot(path=str(out.with_suffix(".png")), full_page=False)
        b.close()
    print("font:", font.name if font else "FC Albert Arabic not found -> Cairo fallback")
    print("wrote", htm, out.with_suffix(".pdf"), out.with_suffix(".png"))
    if prepend:
        prepend_cover(out.with_suffix(".pdf"), prepend)


def prepend_cover(cover_pdf, book_pdf):
    """Insert the cover as page 1 of book_pdf (in place). Idempotent: an existing cover
    (tagged in the PDF metadata) is replaced, not stacked."""
    import fitz
    book_pdf = pathlib.Path(book_pdf)
    book = fitz.open(book_pdf)
    meta = book.metadata or {}
    if meta.get("subject") == "wael-cover":
        book.delete_page(0)
    book.insert_pdf(fitz.open(cover_pdf), start_at=0)
    meta["subject"] = "wael-cover"
    book.set_metadata(meta)
    tmp = book_pdf.with_suffix(".tmp.pdf")
    book.save(tmp, garbage=3, deflate=True)
    book.close()
    tmp.replace(book_pdf)
    print("cover prepended ->", book_pdf)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--niveau", required=True)
    ap.add_argument("--matiere", required=True)
    ap.add_argument("--cours", default="", help="lesson / exam / series name (line omitted if empty)")
    ap.add_argument("--label", default="الدرس:", help='prefix before --cours, e.g. "الامتحان:" or "السلسلة:"')
    ap.add_argument("--prepend", help="book PDF to put this cover in front of (edited in place)")
    ap.add_argument("--logo", default="خطوة بخطوة.png")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    build(a.niveau, a.matiere, a.cours, a.logo, a.out, a.label, a.prepend)
