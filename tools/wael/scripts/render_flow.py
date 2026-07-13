#!/usr/bin/env python3
"""
Wael Design System — book-flow renderer (framed edition).

Renders a continuous .flow document (see template-flow.html / book-head.html) to ONE
multi-page A4 PDF. Every page carries:
  - a decorative border box  -> drawn in the HTML by the .pageframe fixed overlay
    (repeats on every page, stays full-height even where a chapter ends early);
  - a running header  (loops mark + WaelDocuments  ·  matière)  -> top margin;
  - a running footer  (social icons + waeldocuments.com + phone  ·  page number)
    -> bottom margin.
The header/footer live in the page margins, just OUTSIDE the .pageframe box, so they
never collide with body text. Supplied here as Chromium running templates so they are
placed automatically on every page — never by hand.

Usage:
    python render_flow.py path/to/book.html
    python render_flow.py book.html --subject "Recueil — Bac" --phone "+216 50 45 40 40"

Header/footer values are read from <body data-subject data-site data-phone>;
--subject/--site/--phone/--handle override them. Deliver the PDF as authoritative + HTML.

Deps: pip install playwright && playwright install chromium
      PyMuPDF (fitz) for the verification rasterization  (poppler/pdftoppm not required).
"""
import argparse, pathlib
from playwright.sync_api import sync_playwright

# ---- brand marks -------------------------------------------------------------
LOOPS = ("<svg width='17' height='11' viewBox='0 0 40 24' style='vertical-align:-1px'>"
         "<g fill='none' stroke='{c}' stroke-width='2.6'>"
         "<circle cx='13' cy='12' r='9'/><circle cx='27' cy='12' r='9'/></g></svg>")

def _svg(inner, ink, s=12):
    return (f"<svg width='{s}' height='{s}' viewBox='0 0 24 24' "
            f"style='vertical-align:-2px'>{inner.replace('INK', ink)}</svg>")

def facebook(ink, s=12):
    return _svg("<path fill='INK' d='M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V3.9"
                "c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2V10H8v3h2.5v8h3z'/>", ink, s)

def instagram(ink, s=12):
    return _svg("<rect x='3' y='3' width='18' height='18' rx='5' fill='none' stroke='INK' stroke-width='2'/>"
                "<circle cx='12' cy='12' r='4' fill='none' stroke='INK' stroke-width='2'/>"
                "<circle cx='17.2' cy='6.8' r='1.35' fill='INK'/>", ink, s)

def tiktok(ink, s=12):
    return _svg("<path fill='INK' d='M16.5 3c.25 1.6 1.16 2.98 2.5 3.66.62.32 1.3.5 2 .55V10"
                "c-1.28-.02-2.53-.36-3.64-.98v5.53a5.6 5.6 0 1 1-5.6-5.6c.28 0 .56.02.83.06v2.6"
                "a2.98 2.98 0 1 0 2.1 2.85V3h1.81z'/>", ink, s)

def youtube(ink, s=12):
    return _svg("<rect x='2' y='5.2' width='20' height='13.6' rx='4' fill='INK'/>"
                "<path d='M10 8.6l6 3.4-6 3.4z' fill='#fff'/>", ink, s)

SOCIALS = {"facebook": facebook, "instagram": instagram, "tiktok": tiktok, "youtube": youtube}


def header_html(subject, accent, ink, pad_l="14mm", pad_r="14mm"):
    return (
        f"<div style='width:100%;box-sizing:border-box;padding:0 {pad_r} 0 {pad_l};margin-top:9mm;"
        "font-family:\"Segoe UI\",Roboto,sans-serif;display:flex;justify-content:space-between;"
        "align-items:flex-end;-webkit-print-color-adjust:exact;'>"
        f"<span style='font-size:9px;font-weight:700;color:{ink};letter-spacing:.02em;'>"
        f"{LOOPS.format(c=accent)}&nbsp;WaelDocuments</span>"
        f"<span style='font-size:8px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;"
        f"color:{accent};'>{subject}</span></div>")


def footer_html(site, phone, handle, socials, accent, ink, pad_l="14mm", pad_r="14mm"):
    icons = "".join(f"<span style='margin-right:4px'>{SOCIALS[k](ink,12)}</span>"
                    for k in socials if k in SOCIALS)
    hnd = (f"<span style='color:{ink};font-weight:600;margin-right:8px;'>{handle}</span>"
           if handle else "")
    return (
        f"<div style='width:100%;box-sizing:border-box;padding:0 {pad_r} 0 {pad_l};margin-bottom:7mm;"
        "font-family:\"Segoe UI\",Roboto,sans-serif;display:flex;justify-content:space-between;"
        "align-items:center;-webkit-print-color-adjust:exact;'>"
        f"<span style='display:inline-flex;align-items:center;font-size:8px;color:#8a8a93;"
        f"letter-spacing:.06em;'>{icons}{hnd}"
        f"<span style='color:{ink};'>{site}&nbsp;·&nbsp;{phone}</span></span>"
        f"<span style='font-size:8.5px;font-weight:700;color:{ink};font-family:monospace;'>"
        "<span class='pageNumber'></span> / <span class='totalPages'></span></span></div>")


def main(html_path, subject, site, phone, handle, socials):
    src = pathlib.Path(html_path).resolve()
    pdf = src.with_suffix(".pdf")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(src.as_uri())
        try:
            pg.wait_for_function(
                "() => (!document.querySelector('script[src*=\"mathjax\"]')) "
                "|| (window.MathJax && document.querySelectorAll('mjx-container').length > 0)",
                timeout=30000)
        except Exception:
            pass
        pg.evaluate("async()=>{ if(document.fonts && document.fonts.ready) await document.fonts.ready; }")
        pg.wait_for_timeout(1200)

        meta = pg.evaluate("""() => {
            const b = document.body, f = document.querySelector('.flow');
            return {
              subject: b.dataset.subject || '',
              site: b.dataset.site || 'waeldocuments.com',
              phone: b.dataset.phone || '',
              handle: b.dataset.handle || '',
              dir: (b.getAttribute('dir') || document.documentElement.getAttribute('dir') || 'ltr').toLowerCase(),
              mono: !!(f && f.classList.contains('mono')) || !(f && f.classList.contains('colored'))
            };
        }""")
        # spiral gutter follows text direction: RTL binds right, LTR binds left
        GUTTER, OUTER = "23mm", "14mm"
        pad_l, pad_r = (OUTER, GUTTER) if meta["dir"] == "rtl" else (GUTTER, OUTER)
        subject = subject or meta["subject"]
        site = site or meta["site"]
        phone = phone or meta["phone"]
        handle = handle if handle is not None else meta["handle"]
        if meta["mono"]:
            accent, ink = "#101012", "#101012"
        else:
            accent, ink = "#c98a00", "#173f6d"   # gold loops/label accent, navy wordmark & icons

        pg.pdf(
            path=str(pdf), format="A4", print_background=True,
            display_header_footer=True,
            header_template=header_html(subject, accent, ink, pad_l, pad_r),
            footer_template=footer_html(site, phone, handle, socials, accent, ink, pad_l, pad_r),
            margin={"top": "22mm", "bottom": "18mm", "left": pad_l, "right": pad_r},  # spiral gutter: 23mm spine / 14mm outer, side by dir
        )
        b.close()

    # page count + visual verification via PyMuPDF (no poppler needed)
    try:
        import fitz
        doc = fitz.open(str(pdf))
        print(f"PDF written: {pdf}  (Pages: {doc.page_count})")
        stem = str(src.with_suffix("")) + "_page"
        for i in range(doc.page_count):
            doc[i].get_pixmap(dpi=110).save(f"{stem}-{i+1:02d}.png")
        print(f"Rasterized {doc.page_count} pages -> {stem}-NN.png — eyeball the flow.")
    except Exception as e:
        print(f"PDF written: {pdf}  (rasterize skipped: {e})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Render a .flow book to a framed, branded A4 PDF.")
    ap.add_argument("html")
    ap.add_argument("--subject", default="")
    ap.add_argument("--site", default="")
    ap.add_argument("--phone", default="")
    ap.add_argument("--handle", default=None, help="social handle shown by the icons, e.g. @WaelDocuments")
    ap.add_argument("--socials", default="facebook,instagram,tiktok,youtube",
                    help="comma list from: facebook,instagram,tiktok,youtube")
    a = ap.parse_args()
    socials = [s.strip() for s in a.socials.split(",") if s.strip()]
    main(a.html, a.subject, a.site, a.phone, a.handle, socials)
