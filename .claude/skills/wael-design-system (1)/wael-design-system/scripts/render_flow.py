#!/usr/bin/env python3
"""
Wael book-flow renderer.

Renders a continuous .flow document to ONE multi-page A4 PDF.

Two modes:
  * plain (no frame): a light running header/footer + page number (legacy).
  * FRAMED (--frame assets/frames/<name>): applies a swappable frame preset —
    a full-page border, a branded header, and a branded footer with the page
    number — to EVERY page, using the preset's common margins. Swap the whole
    book's frame by pointing --frame at a different preset folder.

Usage:
  python render_flow.py book.html
  python render_flow.py book.html --frame assets/frames/classic
  python render_flow.py book.html --frame assets/frames/classic --cta-image cta.png

Header/footer text comes from <body> data-* attributes:
  data-chapter, data-subject, data-site, data-phone, data-handle, data-cta
(--subject/--site/--phone/--chapter override). A frame preset folder holds
margins.json, border.css, header.html, footer.html with {{CHAPTER}} {{PHONE}}
{{HANDLE}} {{CTA}} placeholders.

Deps: pip install playwright && playwright install chromium ; poppler (pdftoppm).
"""
import argparse, base64, json, pathlib, subprocess
from playwright.sync_api import sync_playwright

LOOPS = ("<svg width='16' height='10' viewBox='0 0 40 24' style='vertical-align:middle'>"
         "<g fill='none' stroke='{c}' stroke-width='2.6'>"
         "<circle cx='13' cy='12' r='9'/><circle cx='27' cy='12' r='9'/></g></svg>")


def plain_header(subject, accent, ink):
    return (f"<div style='font-family:monospace;font-size:8px;letter-spacing:.14em;text-transform:uppercase;"
            f"color:#8a8a93;width:100%;padding:0 16mm;box-sizing:border-box;display:flex;"
            f"justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact;'>"
            f"<span style='color:{ink};font-weight:700;'>{LOOPS.format(c=accent)}&nbsp;WaelDocuments</span>"
            f"<span style='color:{accent};'>{subject}</span></div>")


def plain_footer(site, phone, accent, ink):
    return (f"<div style='font-family:monospace;font-size:7.5px;letter-spacing:.1em;text-transform:uppercase;"
            f"color:#8a8a93;width:100%;padding:0 16mm;box-sizing:border-box;display:flex;"
            f"justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact;'>"
            f"<span style='color:{ink};'>{LOOPS.format(c=accent)}&nbsp;{site}&nbsp;·&nbsp;{phone}</span>"
            f"<span style='color:{ink};font-weight:700;'><span class='pageNumber'></span> / "
            f"<span class='totalPages'></span></span></div>")


def fill(tmpl, data):
    for k, v in data.items():
        tmpl = tmpl.replace("{{" + k + "}}", v)
    return tmpl


def main(html_path, frame, overrides, cta_image):
    src = pathlib.Path(html_path).resolve()
    pdf = src.with_suffix(".pdf")
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pg.goto(src.as_uri())
        try:
            pg.wait_for_function(
                "() => (!document.querySelector('script[src*=\"mathjax\"]')) "
                "|| (window.MathJax && document.querySelectorAll('mjx-container').length > 0)",
                timeout=20000)
        except Exception:
            pass
        pg.evaluate("async()=>{ if(document.fonts && document.fonts.ready) await document.fonts.ready; }")
        pg.wait_for_timeout(1000)

        meta = pg.evaluate("""() => { const b = document.body; return {
            chapter: b.dataset.chapter || '', subject: b.dataset.subject || '',
            site: b.dataset.site || 'waeldocuments.com', phone: b.dataset.phone || '',
            handle: b.dataset.handle || '@WaelAcademy',
            cta: b.dataset.cta || 'سجل معانا وأقرى عن بعد مع منصة Wael Academy',
            mono: !!document.querySelector('.flow.mono') }; }""")
        for k, v in overrides.items():
            if v: meta[k] = v

        if frame:
            fdir = pathlib.Path(frame)
            margins = json.loads((fdir / "margins.json").read_text())
            margin = {k: margins[k] for k in ("top", "bottom", "left", "right")}
            border_css = (fdir / "border.css").read_text()
            header_html = (fdir / "header.html").read_text()
            footer_html = (fdir / "footer.html").read_text()
            cta = meta["cta"]
            if cta_image:
                data = base64.b64encode(pathlib.Path(cta_image).read_bytes()).decode()
                cta = f"<img src='data:image/png;base64,{data}' style='height:15px;vertical-align:middle'>"
            fields = {"CHAPTER": meta["chapter"], "SUBJECT": meta["subject"],
                      "PHONE": meta["phone"], "HANDLE": meta["handle"], "CTA": cta}
            header_html = fill(header_html, fields)
            footer_html = fill(footer_html, fields)
            pg.add_style_tag(content=border_css)
            pg.evaluate("(h)=>document.body.insertAdjacentHTML('afterbegin', h)",
                        '<div class="wael-frame-border"></div>')
            pg.pdf(path=str(pdf), format="A4", print_background=True, display_header_footer=True,
                   header_template=header_html, footer_template=footer_html, margin=margin)
        else:
            accent, ink = ("#101012", "#101012") if meta["mono"] else ("#c98a00", "#173f6d")
            pg.pdf(path=str(pdf), format="A4", print_background=True, display_header_footer=True,
                   header_template=plain_header(meta["subject"], accent, ink),
                   footer_template=plain_footer(meta["site"], meta["phone"], accent, ink),
                   margin={"top": "20mm", "bottom": "16mm", "left": "16mm", "right": "16mm"})
        b.close()

    try:
        info = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True)
        pages = next((l for l in info.stdout.splitlines() if l.startswith("Pages:")), "")
        print(f"PDF written: {pdf}  {pages.strip()}" + (f"  [frame: {frame}]" if frame else ""))
    except Exception:
        print(f"PDF written: {pdf}")
    try:
        subprocess.run(["pdftoppm", "-png", "-r", "110", str(pdf),
                        str(src.with_suffix("")) + "_page"], check=True)
        print("Rasterized pages next to the PDF — eyeball the frame on every page.")
    except Exception as e:
        print(f"(skip rasterize: {e})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Render a .flow book to a framed A4 PDF.")
    ap.add_argument("html")
    ap.add_argument("--frame", default="", help="frame preset folder (e.g. assets/frames/classic)")
    ap.add_argument("--cta-image", default="", help="optional PNG to use for the Arabic CTA")
    ap.add_argument("--chapter", default=""); ap.add_argument("--subject", default="")
    ap.add_argument("--site", default=""); ap.add_argument("--phone", default="")
    a = ap.parse_args()
    ov = {"chapter": a.chapter, "subject": a.subject, "site": a.site, "phone": a.phone}
    main(a.html, a.frame, ov, a.cta_image)
